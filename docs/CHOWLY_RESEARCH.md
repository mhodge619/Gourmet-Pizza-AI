# Can Eric send a pay-at-pickup ticket through Chowly?

**Research date · December 17, 2026 · One proposed location in Redlands, California**

There is a documented Chowly connection to SpeedLine and a precedent for a voice ordering partner. **Access for Eric, the unpaid ticket and the added cost are still unconfirmed.** Get both vendors to confirm the payment behavior and quote the change in writing before building a connector.

The project owner reports that the shop already uses Chowly in the background. This research covers public information. The shop’s contract, account configuration and installed SpeedLine version have not been checked.

## What the vendors have established

| Question | What we know |
|---|---|
| Can Chowly send orders to SpeedLine? | [SpeedLine lists Chowly](https://www.speedlinesolutions.com/partners) as a partner using SpeedLine Connect. Its [Chowly overview](https://www.speedlinesolutions.com/chowly) describes automated acceptance and kitchen routing. Staff must approve an order in our app **before** we transmit it. |
| Has a custom phone ordering system done this with Chowly? | [Voicify announced a voice ordering partnership in 2023](https://www.prnewswire.com/news-releases/voicify-and-chowly-partner-to-provide-voice-ai-ordering-to-restaurants-302001077.html). It establishes a precedent for sending voice orders to Chowly. The announcement does not specify the payment behavior of a SpeedLine ticket. |
| Can we get permission to create orders? | [Chowly invites technology partners](https://chowly.com/partnerships/). I found no public self-service sign-up for access to submit custom orders. Ask about a one-location pilot, developer documentation, a test account, eligibility, certification and lead time. |
| Can the customer pay at the counter? | The [SpeedLine Connect guide](https://www.speedlinesolutions.com/hubfs/SpeedLine%20Connect%20Flyer.pdf) lists automated phone ordering and exchanges of ticket and payment data. I found no public confirmation that this specific path leaves the entire balance open for collection. |

## What to ask on Friday

“Could the person who manages our Chowly account introduce me to their rep and our SpeedLine dealer? I’d like a written answer on pay-at-pickup orders and the extra cost for one location. We can leave the account and the store equipment as they are.”

Ask for the relevant fee lines from the current agreement and a recent invoice, with private details removed. An account holder can compare them without sharing credentials.

## Copyable inquiry for Chowly

Send through the shop’s account contact with management’s permission, or use [Chowly Partnerships](https://get.chowlyinc.com/chowly-partnership). The [contact page](https://chowly.com/company/contact/) lists a Partnerships link and existing-customer support.

**Subject** — One-location voice ordering pilot with SpeedLine and payment at pickup

Hello Chowly Partnerships,

I’m developing a voice ordering assistant for a potential pilot at a California pizza restaurant that already uses Chowly and SpeedLine. Our application would submit a pickup order only after the caller confirms it and an employee approves it. The cashier would collect payment in SpeedLine when the customer arrives.

1. Do you accept independent voice ordering providers for one location? Can we receive developer documentation and sandbox access for creating orders and checking their status?
2. Can your SpeedLine integration create a pickup ticket with the entire total due, no payment recorded and no card authorization? Can the cashier close that same ticket with cash or card at pickup?
3. Can we use the shop’s regular pickup prices, map two specialty halves to one pizza, preserve modifiers and verify the final tax and total? Are any customer fees or channel markups applied?
4. Can we retrieve the SpeedLine ticket number and check the result after a timeout without creating a duplicate order or kitchen print?
5. Please quote the additional charges for one existing location, separating software provider fees from restaurant fees. Include setup, testing, certification, monthly minimums, per-order charges, required products, term and any minimum location or volume requirements. What would the first month and later months cost at 100, 300 and 600 accepted orders?

Please send information and a quote only. No account changes, activation, live orders or charges are authorized.

Thank you.

## Ask SpeedLine separately

Use the shop’s dealer or [SpeedLine’s partner team](https://www.speedlinesolutions.com/partners). Ask them to confirm the installed version, existing Connect entitlement, any extra license or support costs, and whether an order received through Chowly can stay open while it prints once in the kitchen. Ask how to test this off the live register. If Chowly cannot support it, ask about direct Connect eligibility for automated telephone ordering.

## What to budget

Section 6 of [Chowly’s restaurant terms](https://chowly.com/terms-and-conditions/) gives a default **$35 monthly minimum per location** unless the onboarding form says otherwise. The form sets the actual fees. The minimum is for the restaurant account. It gives no price for Eric’s API access. [Chowly describes its pricing](https://chowly.com/resources/comparison/chowly-vs-chownow-comparison/) as dependent on location count and product mix.

The [SpeedLine Connect guide](https://www.speedlinesolutions.com/hubfs/SpeedLine%20Connect%20Flyer.pdf) describes support and maintenance charges for certain third-party setups, with conditions involving SpeedDine and SpeedLine Marketplace. The guide gives no dollar figure. Check whether the existing shop agreement covers another order source.

| Added cost to compare | Developer pays | Shop pays |
|---|---|---|
| One-time onboarding, certification and menu mapping | Await quote | Await quote |
| Monthly platform, location or support charges | Await quote | Await quote |
| Per-order fees, minimums and included orders | Await quote | Await quote |
| Extra SpeedLine fees, if applicable | Await quote | Await quote |

Compare each new monthly bill with the existing bill at the same order volume. Count only the increase, plus any separate developer charges. Ask whether transaction fees count toward a minimum. Add one-time costs once. Keep voice, carrier and hosting expenses separate.

**Sensitivity example only.** Each additional $0.10 per accepted order would add $10 at 100 orders, $30 at 300 and $60 at 600, before any minimums. Those are arithmetic examples. Neither vendor quoted this rate.

## Test that would settle the question

In a vendor-approved test environment, use fictional data and the [half-and-half demo](../demo/MANAGER_VIDEO.md). Check these results with the dealer.

- Before staff approval, and after rejection, SpeedLine receives nothing. Allergy callbacks and pending prices must be resolved before any export.
- After approval, there is exactly one pickup ticket with one 16-inch pizza, both specialty halves, half a garlic bread loaf and two waters. Confirm the shop-approved prices, tax and total.
- The amount paid is zero. The full total is still due. A ticket marked as already paid in cash would fail this test.
- The cashier can collect payment once on that same test ticket. A repeated delivery after a lost reply creates no second ticket or kitchen print.

Until the vendors confirm access, price and this behavior, keep Eric’s tickets on the employee dashboard.
