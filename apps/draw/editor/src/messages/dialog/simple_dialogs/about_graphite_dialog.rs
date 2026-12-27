use crate::application::commit_info_localized;
use crate::messages::layout::utility_types::widget_prelude::*;
use crate::messages::prelude::*;

/// A dialog for displaying information on [BuildMetadata] viewable via *Help* > *About Graphite* in the menu bar.
pub struct AboutGraphiteDialog {
	pub localized_commit_date: String,
	pub localized_commit_year: String,
}

impl DialogLayoutHolder for AboutGraphiteDialog {
	const ICON: &'static str = "GraphiteLogo";
	const TITLE: &'static str = "About TheOpenAir Draw";

	fn layout_buttons(&self) -> Layout {
		let widgets = vec![TextButton::new("OK").emphasized(true).on_update(|_| DialogMessage::Close.into()).widget_instance()];

		Layout(vec![LayoutGroup::row(widgets)])
	}

	fn layout_column_2(&self) -> Layout {
		let mut widgets = Vec::new();

		// Cloning here and below seems to be necessary to appease the borrow checker, as far as I can tell.
		let localized_commit_year = self.localized_commit_year.clone();
		widgets.push(
			TextButton::new("Licenses")
				.icon("License")
				.tooltip_description("Shows the licenses of the open source code inside this app.")
				.flush(true)
				.on_update(move |_| {
					DialogMessage::RequestLicensesDialogWithLocalizedCommitDate {
						localized_commit_year: localized_commit_year.clone(),
					}
					.into()
				})
				.widget_instance(),
		);

		Layout(vec![LayoutGroup::column(widgets)])
	}
}

impl LayoutHolder for AboutGraphiteDialog {
	fn layout(&self) -> Layout {
		Layout(vec![
			LayoutGroup::row(vec![TextLabel::new("TheOpenAir Draw, by Timidlly").bold(true).widget_instance()]),
			LayoutGroup::row(vec![TextLabel::new("Your drawings stay on this device.").widget_instance()]),
			LayoutGroup::row(vec![
				TextLabel::new(format!(
					"Based on Graphite, copyright © {} Graphite contributors.\nIt is not made or endorsed by the Graphite project.",
					self.localized_commit_year
				))
				.multiline(true)
				.widget_instance(),
			]),
			LayoutGroup::row(vec![TextLabel::new(commit_info_localized(&self.localized_commit_date)).multiline(true).widget_instance()]),
		])
	}
}
