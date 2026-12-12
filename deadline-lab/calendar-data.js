// Synthetic evidence only. No ICS files.
const CALENDAR = {
  "checkpoints": [
    "2026-12-13T01:00:00Z",
    "2027-04-03T15:25:00Z"
  ],
  "cases": [
    {
      "id": "early",
      "title": "灯语装置 · 第一次读数",
      "stamp": "2027-04-04T02:25+11:00",
      "count": 1,
      "candidates": [
        "2027-04-03T15:25:00Z"
      ],
      "decision": "2027-04-03T15:25:00Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": null,
      "uid": "urn:uuid:2bdaed52-7c71-5ebd-8699-e07fa59c6aab",
      "checks": [
        {
          "code": "ready",
          "reason": "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"
        },
        {
          "code": "closed",
          "reason": "已到或已过投稿截止。练习将到点视为关闭。"
        }
      ]
    },
    {
      "id": "repeat",
      "title": "灯语装置 · 只给地区",
      "stamp": "2027-04-04T02:25[Australia/Melbourne]",
      "count": 2,
      "candidates": [
        "2027-04-03T15:25:00Z",
        "2027-04-03T16:25:00Z"
      ],
      "decision": null,
      "reason": "当地时钟两次经过这一时刻，需注明偏移量。",
      "supersededBy": null,
      "uid": "urn:uuid:aa2b7c55-0ff6-58a2-b73a-d1fa3e00756e",
      "checks": [
        {
          "code": "ambiguous",
          "reason": "同一钟面出现两次。必须先确认使用哪个 UTC 偏移。"
        },
        {
          "code": "ambiguous",
          "reason": "同一钟面出现两次。必须先确认使用哪个 UTC 偏移。"
        }
      ]
    },
    {
      "id": "late",
      "title": "灯语装置 · 第二次读数",
      "stamp": "2027-04-04T02:25+10:00",
      "count": 1,
      "candidates": [
        "2027-04-03T16:25:00Z"
      ],
      "decision": "2027-04-03T16:25:00Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": null,
      "uid": "urn:uuid:e1945f8c-ff28-5f23-b31e-c91dc051372d",
      "checks": [
        {
          "code": "ready",
          "reason": "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"
        },
        {
          "code": "ready",
          "reason": "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"
        }
      ]
    },
    {
      "id": "gap",
      "title": "海雾展 · 跳过的时间",
      "stamp": "2027-10-03T02:25[Australia/Melbourne]",
      "count": 0,
      "candidates": [],
      "decision": null,
      "reason": "当地时钟跳过了这一时刻。",
      "supersededBy": null,
      "uid": "urn:uuid:b313ce21-094f-50f6-bd00-64ad0dffaf15",
      "checks": [
        {
          "code": "gap",
          "reason": "当地时钟跳过了这个读数，不能自行顺延。"
        },
        {
          "code": "gap",
          "reason": "当地时钟跳过了这个读数，不能自行顺延。"
        }
      ]
    },
    {
      "id": "normal",
      "title": "海雾展 · 正常时间",
      "stamp": "2027-10-03T03:25[Australia/Melbourne]",
      "count": 1,
      "candidates": [
        "2027-10-02T16:25:00Z"
      ],
      "decision": "2027-10-02T16:25:00Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": null,
      "uid": "urn:uuid:1f14669f-a088-58c2-82b5-06ad1eac27e2",
      "checks": [
        {
          "code": "ready",
          "reason": "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"
        },
        {
          "code": "ready",
          "reason": "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"
        }
      ]
    },
    {
      "id": "floating",
      "title": "拾光册 · 漏写时区",
      "stamp": "2027-02-14T20:30",
      "count": null,
      "candidates": [],
      "decision": null,
      "reason": "缺少明确的时区偏移量。",
      "supersededBy": null,
      "uid": "urn:uuid:41aec903-0009-52c4-a29f-a1c08a60b86b",
      "checks": [
        {
          "code": "incomplete",
          "reason": "时间信息不足。缺少明确的时区偏移量。"
        },
        {
          "code": "incomplete",
          "reason": "时间信息不足。缺少明确的时区偏移量。"
        }
      ]
    },
    {
      "id": "old",
      "title": "风铃展 · 原公告",
      "stamp": "2027-01-03T08:05:09+09:00",
      "count": 1,
      "candidates": [
        "2027-01-02T23:05:09Z"
      ],
      "decision": "2027-01-02T23:05:09Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": "new",
      "uid": "urn:uuid:d2cc04ca-4061-55fe-bd5c-5047b4672d2b",
      "checks": [
        {
          "code": "superseded",
          "reason": "原公告已被更正取代。请单独核对更正公告，不能回退到旧日期。"
        },
        {
          "code": "superseded",
          "reason": "原公告已被更正取代。请单独核对更正公告，不能回退到旧日期。"
        }
      ]
    },
    {
      "id": "new",
      "title": "风铃展 · 更正公告",
      "stamp": "2027-01-01T08:05:09[Asia/Tokyo]",
      "replaces": "old",
      "count": 1,
      "candidates": [
        "2026-12-31T23:05:09Z"
      ],
      "decision": "2026-12-31T23:05:09Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": null,
      "uid": "urn:uuid:9a529969-52e3-5fcd-93b0-14ee0f064ea6",
      "checks": [
        {
          "code": "ready",
          "reason": "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"
        },
        {
          "code": "closed",
          "reason": "已到或已过投稿截止。练习将到点视为关闭。"
        }
      ]
    },
    {
      "id": "closed",
      "title": "雪线画册 · 到点关闭",
      "stamp": "2026-12-13T12:00+11:00",
      "count": 1,
      "candidates": [
        "2026-12-13T01:00:00Z"
      ],
      "decision": "2026-12-13T01:00:00Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": null,
      "uid": "urn:uuid:be793d10-7c38-5b4c-9400-f6d9cd222d47",
      "checks": [
        {
          "code": "closed",
          "reason": "已到或已过投稿截止。练习将到点视为关闭。"
        },
        {
          "code": "closed",
          "reason": "已到或已过投稿截止。练习将到点视为关闭。"
        }
      ]
    },
    {
      "id": "withdrawn",
      "title": "微光剧场 · 公告撤回",
      "stamp": "2027-05-01T14:15Z",
      "withdrawn": true,
      "count": 1,
      "candidates": [
        "2027-05-01T14:15:00Z"
      ],
      "decision": "2027-05-01T14:15:00Z",
      "reason": "按投稿标签筛选，排除其他阶段。",
      "supersededBy": null,
      "uid": "urn:uuid:c55a9fd1-0764-59c6-a656-60c363bc2175",
      "checks": [
        {
          "code": "withdrawn",
          "reason": "公告已撤回。即使能换算为唯一时刻，也不能据此导出。"
        },
        {
          "code": "withdrawn",
          "reason": "公告已撤回。即使能换算为唯一时刻，也不能据此导出。"
        }
      ]
    }
  ]
};
