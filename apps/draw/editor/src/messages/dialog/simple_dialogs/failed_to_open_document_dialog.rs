use crate::messages::layout::utility_types::widget_prelude::*;
use crate::messages::prelude::*;

pub struct FailedToOpenDocumentDialog {
	pub document_name: String,
}

impl DialogLayoutHolder for FailedToOpenDocumentDialog {
	const ICON: &'static str = "Warning";
	const TITLE: &'static str = "Failed to Open Document";

	fn layout_buttons(&self) -> Layout {
		let widgets = vec![TextButton::new("OK").emphasized(true).on_update(|_| DialogMessage::Close.into()).widget_instance()];
		Layout(vec![LayoutGroup::row(widgets)])
	}
}

impl LayoutHolder for FailedToOpenDocumentDialog {
	fn layout(&self) -> Layout {
		let header = if self.document_name.trim().is_empty() {
			"The document couldn't be opened.".to_string()
		} else {
			format!("\"{}\" couldn't be opened.", self.document_name)
		};

		Layout(vec![
			LayoutGroup::row(vec![TextLabel::new(header).bold(true).multiline(true).widget_instance()]),
			LayoutGroup::row(vec![
				TextLabel::new(
					"Sorry about that!\n\
					The file may be damaged, or not a drawing.",
				)
				.multiline(true)
				.widget_instance(),
			]),
		])
	}
}
