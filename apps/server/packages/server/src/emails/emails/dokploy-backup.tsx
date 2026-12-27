import {
	EmailCode,
	EmailDetails,
	EmailHeading,
	EmailLabel,
	EmailLayout,
	EmailStatus,
	EmailText,
} from "../components";

export type TemplateProps = {
	type: "error" | "success";
	errorMessage?: string;
	date: string;
	backupSize?: string;
};

export const DokployBackupEmail = ({
	type = "success",
	errorMessage,
	date = "2023-05-01T00:00:00.000Z",
	backupSize,
}: TemplateProps) => {
	const success = type === "success";
	return (
		<EmailLayout
			preview={`TheOpenAir instance backup ${success ? "succeeded" : "failed"}`}
		>
			<EmailStatus tone={success ? "success" : "error"}>
				{success ? "Backup succeeded" : "Backup failed"}
			</EmailStatus>
			<EmailHeading>TheOpenAir instance backup</EmailHeading>
			<EmailText>
				{success
					? "The backup of your TheOpenAir instance finished successfully."
					: "The backup of your TheOpenAir instance failed. Check the error below."}
			</EmailText>
			<EmailDetails
				rows={[
					{ label: "Content", value: "/etc/dokploy + PostgreSQL" },
					...(backupSize ? [{ label: "Size", value: backupSize }] : []),
					{ label: "Date", value: date },
				]}
			/>
			{!success && (
				<>
					<EmailLabel>Error</EmailLabel>
					<EmailCode>{errorMessage || "Error message not provided"}</EmailCode>
				</>
			)}
		</EmailLayout>
	);
};

export default DokployBackupEmail;
