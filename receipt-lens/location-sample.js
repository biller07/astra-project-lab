/* Four synthetic directories, one independent v1 manifest. No real media. */
(function () {
  "use strict";
  const tide = "TIDE  04:18  1.25 m\n";
  const light = "BEACON  006  GREEN\n";
  const wind = "WIND  NE\n";
  const rain = "RAIN  6.3 mm\n";
  const item = (name, text) => ({
    name, file: new File([text], name.split("/").pop(), { type:"text/plain", lastModified:0 })
  });
  async function record(name, text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", data);
    const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
    return { name, bytes:data.length, sha256 };
  }
  async function locationSample(mode) {
    if (!["single","spread","shared","decoys"].includes(mode)) throw Error("未知样本");
    const records = [
      await record("记录/潮汐.txt", tide),
      await record("记录/灯塔.txt", light),
      await record("归档/灯塔副本.txt", light),
      { name:"记录/风向.txt", bytes:wind.length },
      { ...await record("记录/雨量.txt", rain), pending:true }
    ];
    const files = [
      item("记录/灯塔.txt", light.replace("006","007")),
      item("暂存/风向.txt", wind),
      item("暂存/雨量.txt", rain)
    ];
    if (mode !== "shared") files.push(item("归档/灯塔副本.txt", light));
    if (mode === "single" || mode === "spread") files.push(item("新目录/涨落时刻.txt", tide));
    else files.push(item("新目录/潮汐.txt", tide.replace("1.25","1.26")));
    if (mode === "spread") files.push(item("备份/潮位摘录.txt", tide));
    if (mode === "shared") files.push(item("备份/海岸信号.txt", light));
    return { text:JSON.stringify({version:1,files:records},null,2), files };
  }
  globalThis.LocationSample = locationSample;
  if (typeof module !== "undefined" && module.exports) module.exports = locationSample;
})();
