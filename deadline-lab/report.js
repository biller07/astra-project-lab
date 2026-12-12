// Derived from synthetic fixtures by build_demo.py.
const DATA = {
  "zone": "Australia/Melbourne",
  "cases": [
    {
      "id": "judging",
      "title": "评审排在投递之后",
      "timeline": "投稿截止=2026-12-18T23:00-08:00; 评审开始=2026-12-21T09:00-08:00",
      "gold": "2026-12-19T18:00:00+11:00",
      "baseline": "2026-12-22T04:00:00+11:00",
      "rule": "2026-12-19T18:00:00+11:00",
      "reason": "按投稿标签筛选，排除其他阶段。"
    },
    {
      "id": "missing-zone",
      "title": "投递时间没写时区",
      "timeline": "submit by=2026-12-08T17:00; results=2026-12-16T09:00Z",
      "gold": null,
      "baseline": "2026-12-16T20:00:00+11:00",
      "rule": null,
      "reason": "缺少明确的时区偏移量。"
    },
    {
      "id": "conflict",
      "title": "两处截止时间冲突",
      "timeline": "投稿截止=2026-12-11T12:00Z; submissions=2026-12-11T13:00Z",
      "gold": null,
      "baseline": "2026-12-12T00:00:00+11:00",
      "rule": null,
      "reason": "多个投稿截止时间换算后互相冲突。"
    },
    {
      "id": "no-submission",
      "title": "仅有报名和评审",
      "timeline": "报名截止=2026-12-03T08:00Z; 评审结束=2026-12-18T16:00Z",
      "gold": null,
      "baseline": "2026-12-19T03:00:00+11:00",
      "rule": null,
      "reason": "找不到明确的投稿截止标签。"
    },
    {
      "id": "registration",
      "title": "报名早于投递",
      "timeline": "registration=2026-12-01T09:00Z; submissions=2026-12-04T18:00Z",
      "gold": "2026-12-05T05:00:00+11:00",
      "baseline": "2026-12-05T05:00:00+11:00",
      "rule": "2026-12-05T05:00:00+11:00",
      "reason": "按投稿标签筛选，排除其他阶段。"
    },
    {
      "id": "new-year",
      "title": "两种写法指向同一时刻",
      "timeline": "submit by=2026-12-31T19:00Z; 投稿截止=2027-01-01T06:00+11:00",
      "gold": "2027-01-01T06:00:00+11:00",
      "baseline": "2027-01-01T06:00:00+11:00",
      "rule": "2027-01-01T06:00:00+11:00",
      "reason": "多个投稿时间换算后指向同一时刻。"
    },
    {
      "id": "half-hour",
      "title": "半小时偏移与跨日",
      "timeline": "Submission Deadline=2026-08-12T23:45+05:30; winners=2026-08-16T14:45+05:30",
      "gold": "2026-08-13T04:15:00+10:00",
      "baseline": "2026-08-16T19:15:00+10:00",
      "rule": "2026-08-13T04:15:00+10:00",
      "reason": "按投稿标签筛选，排除其他阶段。"
    },
    {
      "id": "date-only",
      "title": "只有日期",
      "timeline": "投稿截止=2026-11-12",
      "gold": null,
      "baseline": null,
      "rule": null,
      "reason": "需要完整的日期、时分与时区。"
    },
    {
      "id": "fold",
      "title": "夏令时结束，时刻重复",
      "timeline": "submit by=2026-04-05T02:15[Australia/Melbourne]",
      "gold": null,
      "baseline": null,
      "rule": null,
      "reason": "当地时钟两次经过这一时刻，需注明偏移量。"
    },
    {
      "id": "gap",
      "title": "夏令时开始，时刻跳过",
      "timeline": "submit by=2026-10-04T02:15[Australia/Melbourne]; results=2026-10-06T14:00Z",
      "gold": null,
      "baseline": "2026-10-07T01:00:00+11:00",
      "rule": null,
      "reason": "当地时钟跳过了这一时刻。"
    },
    {
      "id": "offset-resolves-fold",
      "title": "偏移量消除歧义",
      "timeline": "submit by=2026-04-05T02:15+10:00",
      "gold": "2026-04-05T02:15:00+10:00",
      "baseline": "2026-04-05T02:15:00+10:00",
      "rule": "2026-04-05T02:15:00+10:00",
      "reason": "按投稿标签筛选，排除其他阶段。"
    },
    {
      "id": "after-gap",
      "title": "切换后的有效本地时间",
      "timeline": "提交截止=2026-10-04T03:15[Australia/Melbourne]; 公布结果=2026-10-06T15:00Z",
      "gold": "2026-10-04T03:15:00+11:00",
      "baseline": "2026-10-07T02:00:00+11:00",
      "rule": "2026-10-04T03:15:00+11:00",
      "reason": "按投稿标签筛选，排除其他阶段。"
    },
    {
      "id": "vague-label",
      "title": "截止事项不明",
      "timeline": "deadline=2026-07-07T11:00Z",
      "gold": null,
      "baseline": "2026-07-07T21:00:00+10:00",
      "rule": null,
      "reason": "找不到明确的投稿截止标签。"
    },
    {
      "id": "partial",
      "title": "只有一处注明时区",
      "timeline": "提交截止=2026-09-05T11:00; submit by=2026-09-05T11:00Z",
      "gold": null,
      "baseline": "2026-09-05T21:00:00+10:00",
      "rule": null,
      "reason": "缺少明确的时区偏移量。"
    },
    {
      "id": "extension",
      "title": "延期后仍保留原日期",
      "timeline": "原投稿截止=2026-10-23T14:00Z; 投稿截止=2026-10-25T14:00Z; 评审=2026-10-28T16:00Z",
      "gold": "2026-10-26T01:00:00+11:00",
      "baseline": "2026-10-29T03:00:00+11:00",
      "rule": "2026-10-26T01:00:00+11:00",
      "reason": "按投稿标签筛选，排除其他阶段。"
    },
    {
      "id": "calendar",
      "title": "非闰年的二月二十九日",
      "timeline": "报名截止=2026-02-27T11:00Z; 投稿截止=2026-02-29T11:00Z",
      "gold": null,
      "baseline": null,
      "rule": null,
      "reason": "日期或时刻无效。"
    }
  ]
};
