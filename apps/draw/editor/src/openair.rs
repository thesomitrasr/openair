//! TheOpenAir Draw's own part: what an assistant (or the app's own buttons) can ask the editor for, as JSON.
//! Each command becomes the same messages the editor's own buttons send, in one undo step.

use crate::application::Editor;
use crate::messages::frontend::utility_types::{ExportBounds, FileType};
use crate::messages::portfolio::document::graph_operation::utility_types::TransformIn;
use crate::messages::portfolio::document::utility_types::document_metadata::LayerNodeIdentifier;
use crate::messages::portfolio::document::utility_types::misc::{AlignAggregate, AlignAxis, GroupFolderType};
use crate::messages::prelude::*;
use crate::messages::tool::common_functionality::graph_modification_utils;
use glam::{DAffine2, DVec2};
use graph_craft::document::NodeId;
use graphene_std::Color;
use graphene_std::color::SRGBA8;
use graphene_std::text::{Font, TypesettingConfig};
use graphene_std::vector::style::Stroke;
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Deserialize)]
#[serde(tag = "do", rename_all = "snake_case")]
enum Command {
	New { name: String, width: u32, height: u32 },
	Svg { svg: String, name: Option<String>, x: f64, y: f64 },
	Text { text: String, x: f64, y: f64, size: f64, font: String, style: String, color: String, name: Option<String> },
	Style { ids: Vec<String>, fill: Option<String>, stroke: Option<String>, stroke_width: Option<f64>, opacity: Option<f64> },
	Place { ids: Vec<String>, x: Option<f64>, y: Option<f64>, width: Option<f64>, height: Option<f64>, rotate: Option<f64> },
	Rename { id: String, name: String },
	Show { ids: Vec<String> },
	Select { ids: Vec<String> },
	Delete { ids: Vec<String> },
	Duplicate { ids: Vec<String> },
	Group { ids: Vec<String> },
	Order { ids: Vec<String>, to: String },
	Align { ids: Vec<String>, to: String },
	Undo,
	Redo,
	Fit,
	/// Gets the list of fonts, which the editor otherwise loads only when the Text tool is picked.
	Fonts,
	Export { name: String, format: String, scale: f64, only: Option<String> },
}

fn color(text: &str) -> Result<Option<Color>, String> {
	let text = text.trim();
	if text.eq_ignore_ascii_case("none") {
		return Ok(None);
	}
	SRGBA8::from_hex_str(text).map(|color| Some(Color::from(color))).ok_or_else(|| format!("\"{text}\" is not a color. Use one like #019961, or none."))
}

impl Editor {
	/// The open drawing: its layers from the top down, where each one is, and what is selected.
	pub fn openair_state(&self) -> String {
		let portfolio = &self.dispatcher.message_handlers.portfolio_message_handler;
		let Some(document) = portfolio.active_document() else {
			return json!({ "open": false, "drawings": portfolio.document_ids().count() }).to_string();
		};
		let network = &document.network_interface;
		let metadata = network.document_metadata();
		let selected = network.selected_nodes();
		let round = |v: f64| (v * 100.).round() / 100.;
		let mut layers = Vec::new();
		for layer in metadata.all_layers() {
			let node = layer.to_node();
			let mut entry = json!({
				"id": node.0.to_string(),
				"name": network.display_name(&node, &[]),
				"depth": layer.ancestors(metadata).count().saturating_sub(2),
				"kind": if network.is_artboard(&node, &[]) { "page" } else if layer.has_children(metadata) { "group" } else if metadata.is_text_layer(layer) { "text" } else { "shape" },
				"visible": network.is_visible(&node, &[]),
				"locked": network.is_locked(&node, &[]),
				"selected": selected.selected_nodes().any(|id| *id == node),
			});
			if let Some([min, max]) = metadata.bounding_box_document(layer) {
				let size = max - min;
				entry["x"] = json!(round(min.x));
				entry["y"] = json!(round(min.y));
				entry["width"] = json!(round(size.x));
				entry["height"] = json!(round(size.y));
			}
			layers.push(entry);
		}
		let fonts: Vec<Value> = portfolio.fonts.font_catalog.iter().map(|family| json!(family.name)).collect();
		json!({ "open": true, "name": document.name, "drawings": portfolio.document_ids().count(), "layers": layers, "fonts": fonts }).to_string()
	}

	/// Turns one JSON command into the message to send, or says in plain words what is wrong with it.
	pub fn openair_command(&self, command: &str) -> Result<(Message, Option<String>), String> {
		let command: Command = serde_json::from_str(command).map_err(|error| error.to_string())?;
		let mut out: VecDeque<Message> = VecDeque::new();
		let mut made = None;
		if let Command::Fonts = &command {
			return Ok((FontsMessage::LoadCatalog.into(), None));
		}

		if let Command::New { name, width, height } = &command {
			out.add(PortfolioMessage::NewDocumentWithName { name: name.clone() });
			if *width == 0 || *height == 0 {
				graph_modification_utils::new_background_layer(0, &mut out);
			} else {
				let dimensions = DVec2::new(*width as f64, *height as f64);
				out.add(GraphOperationMessage::NewArtboard {
					id: NodeId::new(),
					location: DVec2::ZERO,
					dimensions,
					background: Color::WHITE,
					clip: true,
				});
				out.add(NavigationMessage::CanvasPan { delta: dimensions });
			}
			out.add(NodeGraphMessage::RunDocumentGraph);
			out.add(ViewportMessage::RepropagateUpdate);
			out.add(DocumentMessage::DeselectAllLayers);
			out.add(DeferMessage::AfterNavigationReady {
				messages: vec![DocumentMessage::ZoomCanvasToFitAll.into(), PortfolioMessage::AutoSaveActiveDocument.into()],
			});
			out.add(DocumentMessage::MarkAsSaved);
			return Ok((Message::Batched { messages: Vec::from(out).into() }, None));
		}

		let portfolio = &self.dispatcher.message_handlers.portfolio_message_handler;
		let document = portfolio.active_document().ok_or("No drawing is open. Use new_drawing first.")?;
		let network = &document.network_interface;
		let metadata = network.document_metadata();
		let find = |ids: &[String]| -> Result<Vec<LayerNodeIdentifier>, String> {
			if ids.is_empty() {
				return Err("Say which layers, by their id from get_state.".into());
			}
			ids.iter()
				.map(|id| metadata.all_layers().find(|layer| layer.to_node().0.to_string() == *id).ok_or_else(|| format!("There is no layer with the id {id}. get_state lists them.")))
				.collect()
		};
		let choose = |layers: &[LayerNodeIdentifier]| NodeGraphMessage::SelectedNodesSet {
			nodes: layers.iter().map(|layer| layer.to_node()).collect(),
		};
		// New layers go on the page when there is one, in the page's own coordinates
		let parent = network.all_artboards().iter().next().copied().unwrap_or(LayerNodeIdentifier::ROOT_PARENT);
		let step = |out: &mut VecDeque<Message>, action: &str| {
			out.add(DocumentMessage::AddTransaction);
			out.add(DocumentMessage::NameInteraction { action: action.into() });
		};

		match command {
			Command::New { .. } | Command::Fonts => {}
			Command::Svg { svg, name, x, y } => {
				step(&mut out, "Added a picture");
				let id = NodeId::new();
				let layer = graph_modification_utils::new_svg_layer(svg, DAffine2::from_translation(DVec2::new(x, y)), false, id, parent, &mut out);
				if let Some(alias) = name {
					out.add(NodeGraphMessage::SetDisplayName {
						node_id: layer.to_node(),
						network_path: Vec::new(),
						alias,
						skip_adding_history_step: true,
					});
				}
				out.add(choose(&[layer]));
				made = Some(id.0.to_string());
			}
			Command::Text { text, x, y, size, font, style, color: fill, name } => {
				let fill = color(&fill)?;
				let family = portfolio.fonts.font_catalog.iter().find(|family| family.name.eq_ignore_ascii_case(&font)).ok_or_else(|| {
					let names: Vec<_> = portfolio.fonts.font_catalog.iter().map(|family| family.name.as_str()).collect();
					format!("There is no font called {font}. There are: {}.", names.join(", "))
				})?;
				let font = portfolio.fonts.font_catalog.normalize(Font::new(family.name.clone(), style));
				step(&mut out, "Added words");
				let id = NodeId::new();
				let layer = LayerNodeIdentifier::new_unchecked(id);
				out.add(GraphOperationMessage::NewTextLayer {
					id,
					text: text.clone(),
					font,
					typesetting: TypesettingConfig { font_size: size, ..Default::default() },
					parent,
					insert_index: 0,
				});
				out.add(GraphOperationMessage::FillColorSet { layer, color: fill });
				out.add(GraphOperationMessage::TransformSet {
					layer,
					transform: DAffine2::from_translation(DVec2::new(x, y)),
					transform_in: TransformIn::Local,
					skip_rerender: false,
				});
				out.add(NodeGraphMessage::SetDisplayName {
					node_id: id,
					network_path: Vec::new(),
					alias: name.unwrap_or_else(|| text.chars().take(24).collect()),
					skip_adding_history_step: true,
				});
				out.add(choose(&[layer]));
				made = Some(id.0.to_string());
			}
			Command::Style { ids, fill, stroke, stroke_width, opacity } => {
				let layers = find(&ids)?;
				step(&mut out, "Changed colors");
				for layer in layers {
					// A picture or a group is painted through the shapes inside it
					let inside: Vec<_> = if layer.has_children(metadata) { layer.descendants(metadata).filter(|child| !child.has_children(metadata)).collect() } else { vec![layer] };
					for layer in inside {
						if let Some(fill) = &fill {
							out.add(GraphOperationMessage::FillColorSet { layer, color: color(fill)? });
						}
						if stroke.is_some() || stroke_width.is_some() {
							let paint = stroke.as_deref().map_or(Ok(Some(Color::BLACK)), color)?;
							let weight = if paint.is_none() { 0. } else { stroke_width.unwrap_or(2.) };
							out.add(GraphOperationMessage::StrokeSet { layer, color: paint, stroke: Stroke::new(weight) });
						}
					}
					if let Some(opacity) = opacity {
						out.add(GraphOperationMessage::OpacitySet { layer, opacity: (opacity / 100.).clamp(0., 1.) });
					}
				}
				out.add(NodeGraphMessage::RunDocumentGraph);
			}
			Command::Place { ids, x, y, width, height, rotate } => {
				let layers = find(&ids)?;
				step(&mut out, "Moved or resized");
				let view = metadata.document_to_viewport;
				for layer in layers {
					let [min, max] = metadata.bounding_box_document(layer).ok_or("That layer has no size yet. Try again in a moment.")?;
					let size = (max - min).max(DVec2::splat(1e-6));
					let scale = match (width, height) {
						(Some(w), Some(h)) => DVec2::new(w / size.x, h / size.y),
						(Some(w), None) => DVec2::splat(w / size.x),
						(None, Some(h)) => DVec2::splat(h / size.y),
						_ => DVec2::ONE,
					};
					let to = DVec2::new(x.unwrap_or(min.x), y.unwrap_or(min.y));
					let middle = to + size * scale / 2.;
					let turn = DAffine2::from_translation(middle) * DAffine2::from_angle(rotate.unwrap_or(0.).to_radians()) * DAffine2::from_translation(-middle);
					let change = turn * DAffine2::from_translation(to) * DAffine2::from_scale(scale) * DAffine2::from_translation(-min);
					out.add(GraphOperationMessage::TransformChange {
						layer,
						transform: view * change * view.inverse(),
						transform_in: TransformIn::Viewport,
						skip_rerender: false,
					});
				}
			}
			Command::Rename { id, name } => {
				let layer = find(&[id])?[0];
				out.add(NodeGraphMessage::SetDisplayName {
					node_id: layer.to_node(),
					network_path: Vec::new(),
					alias: name,
					skip_adding_history_step: false,
				});
			}
			Command::Show { ids } => {
				for layer in find(&ids)? {
					out.add(NodeGraphMessage::ToggleVisibility { node_id: layer.to_node(), network_path: Vec::new() });
				}
			}
			Command::Select { ids } => {
				if ids.is_empty() {
					out.add(DocumentMessage::DeselectAllLayers);
				} else {
					out.add(choose(&find(&ids)?));
				}
			}
			Command::Delete { ids } => {
				out.add(choose(&find(&ids)?));
				out.add(DocumentMessage::DeleteSelectedLayers);
			}
			Command::Duplicate { ids } => {
				out.add(choose(&find(&ids)?));
				out.add(DocumentMessage::DuplicateSelectedLayers);
			}
			Command::Group { ids } => {
				out.add(choose(&find(&ids)?));
				out.add(DocumentMessage::GroupSelectedLayers { group_folder_type: GroupFolderType::Layer });
			}
			Command::Order { ids, to } => {
				out.add(choose(&find(&ids)?));
				out.add(match to.as_str() {
					"front" => DocumentMessage::SelectedLayersRaiseToFront,
					"back" => DocumentMessage::SelectedLayersLowerToBack,
					"up" => DocumentMessage::SelectedLayersRaise,
					"down" => DocumentMessage::SelectedLayersLower,
					_ => return Err("Use front, back, up or down.".into()),
				});
			}
			Command::Align { ids, to } => {
				out.add(choose(&find(&ids)?));
				let (axis, aggregate) = match to.as_str() {
					"left" => (AlignAxis::X, AlignAggregate::Min),
					"center" => (AlignAxis::X, AlignAggregate::Center),
					"right" => (AlignAxis::X, AlignAggregate::Max),
					"top" => (AlignAxis::Y, AlignAggregate::Min),
					"middle" => (AlignAxis::Y, AlignAggregate::Center),
					"bottom" => (AlignAxis::Y, AlignAggregate::Max),
					_ => return Err("Use left, center, right, top, middle or bottom.".into()),
				};
				out.add(DocumentMessage::AlignSelectedLayers { axis, aggregate });
			}
			Command::Undo => out.add(DocumentMessage::Undo),
			Command::Redo => out.add(DocumentMessage::Redo),
			Command::Fit => out.add(DocumentMessage::ZoomCanvasToFitAll),
			Command::Export { name, format, scale, only } => {
				let file_type = match format.as_str() {
					"png" => FileType::Png,
					"jpg" => FileType::Jpg,
					"webp" => FileType::Webp,
					"svg" => FileType::Svg,
					"pdf" => FileType::Pdf,
					_ => return Err("Use png, jpg, webp, svg or pdf.".into()),
				};
				let artboards = network.all_artboards();
				let bounds = match only.as_deref() {
					Some("selection") => ExportBounds::Selection,
					_ => match artboards.iter().next() {
						Some(_) if file_type == FileType::Pdf => ExportBounds::AllArtboards,
						Some(artboard) => ExportBounds::Artboard(*artboard),
						None => ExportBounds::AllArtwork,
					},
				};
				out.add(PortfolioMessage::SubmitDocumentExport {
					name,
					file_type,
					scale_factor: if file_type == FileType::Pdf { 2. } else { scale },
					bounds,
					text_as_outlines: false,
					artboard_name: None,
					artboard_count: 1,
				});
			}
		}
		Ok((Message::Batched { messages: Vec::from(out).into() }, made))
	}
}
