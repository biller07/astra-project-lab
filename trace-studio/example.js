// Fictional measurements for demonstrating the interface only.
globalThis.traceExample = {
  "before": {
    "version": "v0.8.1",
    "cases": [
      {"name": "冷启动", "ms": 432, "ok": true},
      {"name": "配置解析", "ms": 196, "ok": false},
      {"name": "批量写入", "ms": 684, "ok": true},
      {"name": "并发读取", "ms": 528, "ok": false},
      {"name": "缓存命中", "ms": 148, "ok": true}
    ]
  },
  "after": {
    "version": "v0.8.2",
    "cases": [
      {"name": "冷启动", "ms": 324, "ok": true},
      {"name": "配置解析", "ms": 154, "ok": true},
      {"name": "批量写入", "ms": 492, "ok": true},
      {"name": "并发读取", "ms": 412, "ok": true},
      {"name": "缓存命中", "ms": 132, "ok": true}
    ]
  }
}
