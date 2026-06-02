import Indexer from "../src/services/indexer/indexer";

async function main() {
  const idx = new Indexer();
  await idx.start();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
