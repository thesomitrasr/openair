import {
	checkDeletionCode,
	generateDeletionCode,
	serializeDeletionCode,
} from "@dokploy/server/services/account-deletion";
import Stripe from "stripe";
import { describe, expect, test, vi } from "vitest";
import { cancelStripeSubscriptions } from "@/server/utils/billing";

const makeStripe = (
	subscriptions: Array<{ id: string; status: string }>,
	listError?: Error,
) => {
	const stripe = {
		subscriptions: {
			list: vi.fn(() =>
				listError
					? Promise.reject(listError)
					: Promise.resolve({ data: subscriptions }),
			),
			cancel: vi.fn(() => Promise.resolve({})),
		},
	};
	return stripe as unknown as Stripe & typeof stripe;
};

describe("cancelStripeSubscriptions", () => {
	test("cancels every non-terminal subscription without invoicing", async () => {
		const stripe = makeStripe([
			{ id: "sub_active", status: "active" },
			{ id: "sub_incomplete", status: "incomplete" },
			{ id: "sub_past_due", status: "past_due" },
			{ id: "sub_canceled", status: "canceled" },
			{ id: "sub_expired", status: "incomplete_expired" },
		]);

		const result = await cancelStripeSubscriptions("cus_1", stripe);

		expect(stripe.subscriptions.list).toHaveBeenCalledWith({
			customer: "cus_1",
			status: "all",
			limit: 100,
		});
		expect(stripe.subscriptions.cancel).toHaveBeenCalledTimes(3);
		expect(stripe.subscriptions.cancel).toHaveBeenCalledWith("sub_active", {
			invoice_now: false,
			prorate: false,
		});
		expect(result).toEqual({
			cancelledSubscriptions: ["sub_active", "sub_incomplete", "sub_past_due"],
		});
	});

	test("treats a missing customer as having nothing to cancel", async () => {
		const missing = new Stripe.errors.StripeInvalidRequestError({
			type: "invalid_request_error",
			code: "resource_missing",
			message: "No such customer",
		});
		const stripe = makeStripe([], missing);

		const result = await cancelStripeSubscriptions("cus_missing", stripe);

		expect(stripe.subscriptions.cancel).not.toHaveBeenCalled();
		expect(result).toEqual({ cancelledSubscriptions: [] });
	});

	test("propagates unexpected Stripe errors", async () => {
		const failure = new Stripe.errors.StripeAPIError({
			type: "api_error",
			message: "boom",
		});
		const stripe = makeStripe([], failure);

		await expect(cancelStripeSubscriptions("cus_1", stripe)).rejects.toBe(
			failure,
		);
	});
});
