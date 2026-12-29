**Server Injection sends a real Client Message** through the page's Lightstreamer client and current Session. The server application decides which updates follow. To test an incoming Item Update in the page, use [Local Injection]({{site}}docs/local-injection/).

## Send a message

1. Select a [captured Client Message]({{site}}docs/evidence/#client-messages) and choose **Create Server Injection Draft**. To start from scratch, select a live public-API client and choose **Author Client Message**.
2. Verify the page, client and Session. Sending a copy can repeat the original message's effects.
3. Edit the body using the application's message contract. Workbench cannot infer it from an Item Update.
4. Set **Sequence**, **Delay timeout** and **Enqueue while disconnected**. Resolve validation errors and select **Review Client Message**.
5. Check the exact `sendMessage` call. Choose **Back to edit** or **Send Client Message once**.

If sending is unavailable, check for an open Local Injection Draft or Scenario.

## Read the outcome

| Outcome | Meaning |
| --- | --- |
| **Processed** | Lightstreamer handled the message. Verify application effects separately. |
| **Denied** | The server denied the requested outcome. |
| **Discarded** | The message never reached the Metadata Adapter. |
| **Aborted** | Transmission never started. |
| **Server Injection not attempted** | The target failed the final check. |
| **Unknown** | Server effects remain uncertain. |

For **Unknown**, open **Trace details** and investigate the existing request ID. Workbench never retries automatically. **Prepare separate Repeat…** prepares another call that can duplicate effects.

## Review an agent request

Review the [agent's Draft]({{site}}docs/agent-access/#access-and-data) in the Workbench toolbar popup on the target tab. Check the client, current Session, message body and options. Choose **Approve Client Message** or **Discard**. Approval allows the agent to send that exact message once. Repeated execution requests with that ID retrieve the receipt.

## Application Message Recipes

An application can [offer recipes]({{github}}/blob/main/docs/ARCHITECTURE.md#server-injection-delivery-architecture) that fill an authored Draft. Review every argument before sending.

## Data handling

Structural exports and bulk copies omit Client Message bodies. A raw event can contain private data. [Review your export]({{site}}docs/export-and-privacy/#export-evidence) before sharing.
