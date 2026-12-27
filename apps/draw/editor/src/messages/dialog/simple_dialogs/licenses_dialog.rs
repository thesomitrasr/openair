use crate::messages::layout::utility_types::widget_prelude::*;
use crate::messages::prelude::*;

pub struct LicensesDialog {
	pub localized_commit_year: String,
}

impl DialogLayoutHolder for LicensesDialog {
	const ICON: &'static str = "License12px";
	const TITLE: &'static str = "Licenses";

	fn layout_buttons(&self) -> Layout {
		let widgets = vec![TextButton::new("OK").emphasized(true).on_update(|_| DialogMessage::Close.into()).widget_instance()];

		Layout(vec![LayoutGroup::row(widgets)])
	}

	fn layout_column_2(&self) -> Layout {
		#[allow(clippy::type_complexity)]
		let button_definitions: &[(&str, &str, &str, fn() -> Message)] = &[
			(
				"IconsGrid",
				"All licenses",
				"Lists the licenses of the third party open source code inside this app.",
				|| FrontendMessage::TriggerDisplayThirdPartyLicensesDialog.into(),
			),
		];
		let widgets = button_definitions
			.iter()
			.map(|&(icon, label, description, message_factory)| {
				TextButton::new(label)
					.icon(icon)
					.tooltip_description(description)
					.flush(true)
					.on_update(move |_| message_factory())
					.widget_instance()
			})
			.collect();

		Layout(vec![LayoutGroup::column(widgets)])
	}
}

impl LayoutHolder for LicensesDialog {
	fn layout(&self) -> Layout {
		let year = &self.localized_commit_year;
		let description = format!(
			"
			The drawing engine is Graphite, copyright © {year} Graphite\n\
			contributors, used under the Apache License 2.0.\n\
			\n\
			Icons are Lucide, under the ISC license. The fonts are under\n\
			the SIL Open Font License. See \"All licenses\" for the texts.
			"
		);
		let description = description.trim();

		Layout(vec![
			LayoutGroup::row(vec![TextLabel::new("Open source inside TheOpenAir Draw").bold(true).widget_instance()]),
			LayoutGroup::row(vec![TextLabel::new(description).multiline(true).widget_instance()]),
		])
	}
}
