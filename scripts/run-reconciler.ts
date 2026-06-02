import Reconciler from "../src/services/reconciler/reconciler";

async function main() {
  const r = new Reconciler();
  const report = await r.run();
  console.log(
    "Reconciliation report written:",
    JSON.stringify(report, null, 2)
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
