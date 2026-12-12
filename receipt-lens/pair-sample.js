"use strict";

// 海岸观察 · 两次归档的模拟回执。测试从合成字节复算下方摘要，实况素材仅用占位字节。
globalThis.ReceiptPairSample = async function ReceiptPairSample(legacy = false) {
  const photo = { name: "实况/白塔.jpg", bytes: 2048, modified: 1704067200000 };
  const tide = { name: "记录/潮位.csv", bytes: 956, modified: 1704067200000 };
  const notes = {
    name: "记录/观测札记.md", bytes: 62,
    sha256: "6067ec12156b1d3dbdffab11867d316084e289bf431d0903e9f77c0fca2d1829"
  };

  function receipt(files) {
    return JSON.stringify({ version: 1, files }, (key, value) =>
      legacy && key === "sha256" ? undefined : value, 2);
  }

  const before = receipt({
    photo,
    live: {
      name: "实况/白塔.mp4", bytes: 8192,
      sha256: "51f7ed92a6a6d6480a3d4b7334f4aea3944b63c87a4ddfa69a613b3193eebbab"
    },
    tide: { ...tide, sha256: "c71010c97698f155c9637f7a6304e77f518a044be60f1a8ccd26ce92dba04006" },
    wind: { name: "记录/风速.csv", pending: true },
    notes
  });
  const after = receipt({
    photo,
    tide: { ...tide, sha256: "0c76852f264fe8c976e5dc51f6f847b24494f58740be2ffee33f63a936d7fc44" },
    wind: {
      name: "记录/风速.csv", bytes: 52,
      sha256: "9c96b1dfaa5f4d498cc608bddab92085cc750cffc140619043c62f6253b27abf"
    },
    notes,
    sunset: {
      name: "记录/日落.txt", bytes: 31,
      sha256: "15e6c298e6dfe33887ee73d950e3955c65bbc04ef64ed302dbcf4ab97a1ab6b3"
    }
  });
  return { before, after };
};
