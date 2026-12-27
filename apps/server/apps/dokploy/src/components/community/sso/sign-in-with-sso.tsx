// Own work of Timidlly. The original keeps a paid, separately licensed part here, which is not in this app.
import type { ReactNode } from "react";

export const SignInWithSSO = ({
	children,
}: {
	enforce?: boolean;
	children?: (open: () => void) => ReactNode;
}) => <>{children?.(() => {})}</>;
