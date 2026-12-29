Test a changed value by delivering an extra Item Update to the current listeners on one live Subscription. Workbench leaves captured Evidence unchanged and sends nothing to Lightstreamer Server. **Application listeners can still trigger other actions.**

## Test one update

1. Select a [captured Item Update]({{site}}docs/developer-guide/) and choose **Create Local Injection Draft** in Context. For a new COMMAND update, select a live item in Scope and choose **Author COMMAND Item Update**.
2. Check the Subscription, item and Session. Edit one field in the JSON editor.
3. Correct validation errors. For a captured update, choose **Compare Source** to check your changes.
4. Choose **Inject locally** once. Workbench rechecks the Draft and [live target]({{site}}docs/troubleshooting/#local-injection-is-unavailable) before delivery.
5. Read the outcome, look for the **LOCAL** row and verify the page's response separately.

## Test a sequence

Choose **Convert to Scenario** on a Draft. For example, add a COMMAND key, change a field and delete the key.

1. Use **Choose captured updates** or **Add authored update** to add Steps. Each Scenario holds up to 100 explicit Steps for one target.
2. Set delays or use **Add checkpoint** between Steps.
3. Choose **Review Scenario** and check the order, values and timing.
4. Use **Step next** to advance manually or **Play** to run the sequence.

Hiding the panel pauses the Run until you choose **Resume**. **Pause** and **Stop** cannot undo a delivery.

## Check results

Checkpoints can verify delivery, committed Local Evidence, [COMMAND keys]({{site}}docs/command-state/) and field values. Check the page and server separately.

A failure, retired target or unknown delivery stops the Run. **Run again** can repeat effects. If the outcome is unknown, inspect the existing result and avoid repeating the Injection.

See the [Scenario rules]({{github}}/blob/main/docs/adr/0012-run-local-injection-scenarios-as-immutable-single-target-plans.md) or [run tests with an agent]({{site}}docs/agent-access/).

## Test a COMMAND row with an agent

With Workbench 2.3.0 and companion 0.3.0, use an authorized [website session]({{site}}docs/agent-access/#check-the-connection). A shared panel is read-only.

1. Find the exact item and key in [Local Effective COMMAND State]({{site}}docs/command-state/#search-across-subscriptions-with-an-agent).
2. Ask the agent to prepare a patch. Use `ifMatches` to require an expected field value or `ifRow` to require the same row revision. Check the full Draft before authorizing delivery. If the row changed, inspect it again.
3. After delivery, use `wait_for_operation` with the execution ID and an expected value. Set `stableForMs` to check whether that value held during the observation window. A later Server Update can replace it. Verify the page separately.

If the outcome is uncertain, check the existing receipt and avoid repeating delivery. [See a worked example]({{github}}/blob/main/docs/agent-reads.md#prepare-a-command-update).
