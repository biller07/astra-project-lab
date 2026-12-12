// Separate practice, no benchmark scores.
const CLOCKS = [
  {
    "stamp": "2026-10-04T02:25[Australia/Melbourne]",
    "region": "Australia/Melbourne",
    "trialSecondsApart": 3600,
    "attempts": [
      {
        "offset": "+10:00",
        "utc": "2026-10-03T16:25:00Z",
        "back": "2026-10-04T03:25:00+11:00",
        "valid": false
      },
      {
        "offset": "+11:00",
        "utc": "2026-10-03T15:25:00Z",
        "back": "2026-10-04T01:25:00+10:00",
        "valid": false
      }
    ],
    "count": 0,
    "candidates": [],
    "decision": null,
    "reason": "当地时钟跳过了这一时刻。"
  },
  {
    "stamp": "2026-04-05T02:25[Australia/Melbourne]",
    "region": "Australia/Melbourne",
    "trialSecondsApart": 3600,
    "attempts": [
      {
        "offset": "+11:00",
        "utc": "2026-04-04T15:25:00Z",
        "back": "2026-04-05T02:25:00+11:00",
        "valid": true
      },
      {
        "offset": "+10:00",
        "utc": "2026-04-04T16:25:00Z",
        "back": "2026-04-05T02:25:00+10:00",
        "valid": true
      }
    ],
    "count": 2,
    "candidates": [
      "2026-04-04T15:25:00Z",
      "2026-04-04T16:25:00Z"
    ],
    "decision": null,
    "reason": "当地时钟两次经过这一时刻，需注明偏移量。"
  },
  {
    "stamp": "2026-04-05T02:25+11:00",
    "region": null,
    "trialSecondsApart": 0,
    "attempts": [
      {
        "offset": "+11:00",
        "utc": "2026-04-04T15:25:00Z",
        "back": "2026-04-05T02:25:00+11:00",
        "valid": true
      }
    ],
    "count": 1,
    "candidates": [
      "2026-04-04T15:25:00Z"
    ],
    "decision": "2026-04-04T15:25:00Z",
    "reason": "按投稿标签筛选，排除其他阶段。"
  },
  {
    "stamp": "2026-04-05T02:25+10:00",
    "region": null,
    "trialSecondsApart": 0,
    "attempts": [
      {
        "offset": "+10:00",
        "utc": "2026-04-04T16:25:00Z",
        "back": "2026-04-05T02:25:00+10:00",
        "valid": true
      }
    ],
    "count": 1,
    "candidates": [
      "2026-04-04T16:25:00Z"
    ],
    "decision": "2026-04-04T16:25:00Z",
    "reason": "按投稿标签筛选，排除其他阶段。"
  },
  {
    "stamp": "2026-10-04T03:25[Australia/Melbourne]",
    "region": "Australia/Melbourne",
    "trialSecondsApart": 0,
    "attempts": [
      {
        "offset": "+11:00",
        "utc": "2026-10-03T16:25:00Z",
        "back": "2026-10-04T03:25:00+11:00",
        "valid": true
      },
      {
        "offset": "+11:00",
        "utc": "2026-10-03T16:25:00Z",
        "back": "2026-10-04T03:25:00+11:00",
        "valid": true
      }
    ],
    "count": 1,
    "candidates": [
      "2026-10-03T16:25:00Z"
    ],
    "decision": "2026-10-03T16:25:00Z",
    "reason": "按投稿标签筛选，排除其他阶段。"
  },
  {
    "stamp": "2026-04-05T01:45[Australia/Lord_Howe]",
    "region": "Australia/Lord_Howe",
    "trialSecondsApart": 1800,
    "attempts": [
      {
        "offset": "+11:00",
        "utc": "2026-04-04T14:45:00Z",
        "back": "2026-04-05T01:45:00+11:00",
        "valid": true
      },
      {
        "offset": "+10:30",
        "utc": "2026-04-04T15:15:00Z",
        "back": "2026-04-05T01:45:00+10:30",
        "valid": true
      }
    ],
    "count": 2,
    "candidates": [
      "2026-04-04T14:45:00Z",
      "2026-04-04T15:15:00Z"
    ],
    "decision": null,
    "reason": "当地时钟两次经过这一时刻，需注明偏移量。"
  },
  {
    "stamp": "2026-10-04T02:15[Australia/Lord_Howe]",
    "region": "Australia/Lord_Howe",
    "trialSecondsApart": 1800,
    "attempts": [
      {
        "offset": "+10:30",
        "utc": "2026-10-03T15:45:00Z",
        "back": "2026-10-04T02:45:00+11:00",
        "valid": false
      },
      {
        "offset": "+11:00",
        "utc": "2026-10-03T15:15:00Z",
        "back": "2026-10-04T01:45:00+10:30",
        "valid": false
      }
    ],
    "count": 0,
    "candidates": [],
    "decision": null,
    "reason": "当地时钟跳过了这一时刻。"
  },
  {
    "stamp": "2026-10-04T02:30[Australia/Lord_Howe]",
    "region": "Australia/Lord_Howe",
    "trialSecondsApart": 0,
    "attempts": [
      {
        "offset": "+11:00",
        "utc": "2026-10-03T15:30:00Z",
        "back": "2026-10-04T02:30:00+11:00",
        "valid": true
      },
      {
        "offset": "+11:00",
        "utc": "2026-10-03T15:30:00Z",
        "back": "2026-10-04T02:30:00+11:00",
        "valid": true
      }
    ],
    "count": 1,
    "candidates": [
      "2026-10-03T15:30:00Z"
    ],
    "decision": "2026-10-03T15:30:00Z",
    "reason": "按投稿标签筛选，排除其他阶段。"
  }
];
