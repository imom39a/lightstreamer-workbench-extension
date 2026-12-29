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
