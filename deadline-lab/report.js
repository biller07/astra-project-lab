// Derived from synthetic fixtures by build_demo.py.
const DATA = {
  "original": {
    "zone": "Australia/Melbourne",
    "dataset": "original",
    "cases": [
      {
        "id": "judging",
        "title": "评审排在投递之后",
        "timeline": "投稿截止=2026-12-18T23:00-08:00; 评审开始=2026-12-21T09:00-08:00",
        "gold": "2026-12-19T18:00:00+11:00",
        "baseline": "2026-12-22T04:00:00+11:00",
        "previous": "2026-12-19T18:00:00+11:00",
        "rule": "2026-12-19T18:00:00+11:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "missing-zone",
        "title": "投递时间没写时区",
        "timeline": "submit by=2026-12-08T17:00; results=2026-12-16T09:00Z",
        "gold": null,
        "baseline": "2026-12-16T20:00:00+11:00",
        "previous": null,
        "rule": null,
        "reason": "缺少明确的时区偏移量。"
      },
      {
        "id": "conflict",
        "title": "两处截止时间冲突",
        "timeline": "投稿截止=2026-12-11T12:00Z; submissions=2026-12-11T13:00Z",
        "gold": null,
        "baseline": "2026-12-12T00:00:00+11:00",
        "previous": null,
        "rule": null,
        "reason": "多个投稿截止时间换算后互相冲突。"
      },
      {
        "id": "no-submission",
        "title": "仅有报名和评审",
        "timeline": "报名截止=2026-12-03T08:00Z; 评审结束=2026-12-18T16:00Z",
        "gold": null,
        "baseline": "2026-12-19T03:00:00+11:00",
        "previous": null,
        "rule": null,
        "reason": "找不到明确的投稿截止标签。"
      },
      {
        "id": "registration",
        "title": "报名早于投递",
        "timeline": "registration=2026-12-01T09:00Z; submissions=2026-12-04T18:00Z",
        "gold": "2026-12-05T05:00:00+11:00",
        "baseline": "2026-12-05T05:00:00+11:00",
        "previous": "2026-12-05T05:00:00+11:00",
        "rule": "2026-12-05T05:00:00+11:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "new-year",
        "title": "两种写法指向同一时刻",
        "timeline": "submit by=2026-12-31T19:00Z; 投稿截止=2027-01-01T06:00+11:00",
        "gold": "2027-01-01T06:00:00+11:00",
        "baseline": "2027-01-01T06:00:00+11:00",
        "previous": "2027-01-01T06:00:00+11:00",
        "rule": "2027-01-01T06:00:00+11:00",
        "reason": "多个投稿时间换算后指向同一时刻。"
      },
      {
        "id": "half-hour",
        "title": "半小时偏移与跨日",
        "timeline": "Submission Deadline=2026-08-12T23:45+05:30; winners=2026-08-16T14:45+05:30",
        "gold": "2026-08-13T04:15:00+10:00",
        "baseline": "2026-08-16T19:15:00+10:00",
        "previous": "2026-08-13T04:15:00+10:00",
        "rule": "2026-08-13T04:15:00+10:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "date-only",
        "title": "只有日期",
        "timeline": "投稿截止=2026-11-12",
        "gold": null,
        "baseline": null,
        "previous": null,
        "rule": null,
        "reason": "需要完整的日期、时分与时区。"
      },
      {
        "id": "fold",
        "title": "夏令时结束，时刻重复",
        "timeline": "submit by=2026-04-05T02:15[Australia/Melbourne]",
        "gold": null,
        "baseline": null,
        "previous": null,
        "rule": null,
        "reason": "当地时钟两次经过这一时刻，需注明偏移量。"
      },
      {
        "id": "gap",
        "title": "夏令时开始，时刻跳过",
        "timeline": "submit by=2026-10-04T02:15[Australia/Melbourne]; results=2026-10-06T14:00Z",
        "gold": null,
        "baseline": "2026-10-07T01:00:00+11:00",
        "previous": null,
        "rule": null,
        "reason": "当地时钟跳过了这一时刻。"
      },
      {
        "id": "offset-resolves-fold",
        "title": "偏移量消除歧义",
        "timeline": "submit by=2026-04-05T02:15+10:00",
        "gold": "2026-04-05T02:15:00+10:00",
        "baseline": "2026-04-05T02:15:00+10:00",
        "previous": "2026-04-05T02:15:00+10:00",
        "rule": "2026-04-05T02:15:00+10:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "after-gap",
        "title": "切换后的有效本地时间",
        "timeline": "提交截止=2026-10-04T03:15[Australia/Melbourne]; 公布结果=2026-10-06T15:00Z",
        "gold": "2026-10-04T03:15:00+11:00",
        "baseline": "2026-10-07T02:00:00+11:00",
        "previous": "2026-10-04T03:15:00+11:00",
        "rule": "2026-10-04T03:15:00+11:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "vague-label",
        "title": "截止事项不明",
        "timeline": "deadline=2026-07-07T11:00Z",
        "gold": null,
        "baseline": "2026-07-07T21:00:00+10:00",
        "previous": null,
        "rule": null,
        "reason": "找不到明确的投稿截止标签。"
      },
      {
        "id": "partial",
        "title": "只有一处注明时区",
        "timeline": "提交截止=2026-09-05T11:00; submit by=2026-09-05T11:00Z",
        "gold": null,
        "baseline": "2026-09-05T21:00:00+10:00",
        "previous": null,
        "rule": null,
        "reason": "缺少明确的时区偏移量。"
      },
      {
        "id": "extension",
        "title": "延期后仍保留原日期",
        "timeline": "原投稿截止=2026-10-23T14:00Z; 投稿截止=2026-10-25T14:00Z; 评审=2026-10-28T16:00Z",
        "gold": "2026-10-26T01:00:00+11:00",
        "baseline": "2026-10-29T03:00:00+11:00",
        "previous": "2026-10-26T01:00:00+11:00",
        "rule": "2026-10-26T01:00:00+11:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "calendar",
        "title": "非闰年的二月二十九日",
        "timeline": "报名截止=2026-02-27T11:00Z; 投稿截止=2026-02-29T11:00Z",
        "gold": null,
        "baseline": null,
        "previous": null,
        "rule": null,
        "reason": "日期或时刻无效。"
      }
    ]
  },
  "revisions": {
    "zone": "Australia/Melbourne",
    "dataset": "revisions",
    "cases": [
      {
        "id": "fix-no-zone",
        "title": "雾窗插画",
        "timeline": "投稿截止=2027-01-10T22:00+08:00; 更正后的投稿截止=2027-01-12T20:00; 结果公布=2027-01-20T14:00+08:00",
        "gold": null,
        "basis": "更正已取代原截止，新的时间缺时区，不能沿用原偏移。",
        "baseline": "2027-01-20T17:00:00+11:00",
        "previous": "2027-01-11T01:00:00+11:00",
        "rule": null,
        "reason": "更正时间不明确，原截止已失效。缺少明确的时区偏移量。"
      },
      {
        "id": "later-fix",
        "title": "纸船模型",
        "timeline": "投稿截止=2027-02-16T17:00-05:00; 投稿截止更正为=2027-02-17T19:40-05:00",
        "gold": "2027-02-18T11:40:00+11:00",
        "basis": "以更正后十七日十九点四十分为准，向后五小时跨到十八日。",
        "baseline": "2027-02-18T11:40:00+11:00",
        "previous": "2027-02-17T09:00:00+11:00",
        "rule": "2027-02-18T11:40:00+11:00",
        "reason": "采用明确更正的投稿截止时间。"
      },
      {
        "id": "rival-fixes",
        "title": "晨光海报",
        "timeline": "投稿截止=2027-03-12T14:00Z; 更正后的投稿截止=2027-03-13T14:00Z; 更正后的投稿截止=2027-03-14T14:00Z",
        "gold": null,
        "basis": "两条同级更正指向不同日期，没有版本或发布信息判定哪一条生效。",
        "baseline": "2027-03-15T01:00:00+11:00",
        "previous": "2027-03-13T01:00:00+11:00",
        "rule": null,
        "reason": "多条投稿更正指向不同时刻，无法确定哪条生效。"
      },
      {
        "id": "fix-first",
        "title": "星轨装置",
        "timeline": "更正后的投稿截止=2027-04-08T00:15+09:00; 原投稿截止=2027-04-10T18:00+09:00",
        "gold": "2027-04-08T01:15:00+10:00",
        "basis": "更正写在原值前仍有效，八日零点十五分减九小时落在七日。",
        "baseline": "2027-04-10T19:00:00+10:00",
        "previous": null,
        "rule": "2027-04-08T01:15:00+10:00",
        "reason": "采用明确更正的投稿截止时间。"
      },
      {
        "id": "signup-fix",
        "title": "拼布图样",
        "timeline": "报名截止=2027-05-01T10:00+05:30; 投稿截止=2027-05-19T16:15+05:30; 更正后的报名截止=2027-05-04T10:00+05:30",
        "gold": "2027-05-19T20:45:00+10:00",
        "basis": "更正仅影响报名，投稿时刻减五小时三十分得到当天十点四十五分。",
        "baseline": "2027-05-04T14:30:00+10:00",
        "previous": "2027-05-19T20:45:00+10:00",
        "rule": "2027-05-19T20:45:00+10:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "plain-utc",
        "title": "纸雕纹样",
        "timeline": "征稿开始=2027-06-01T08:00Z; 投稿截止=2027-06-23T18:00Z; 评审结束=2027-06-29T16:00Z",
        "gold": "2027-06-24T04:00:00+10:00",
        "basis": "投稿截止已标明 UTC，开场与评审时刻不参与计算。",
        "baseline": "2027-06-30T02:00:00+10:00",
        "previous": "2027-06-24T04:00:00+10:00",
        "rule": "2027-06-24T04:00:00+10:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "east-roll",
        "title": "海岛谜题",
        "timeline": "报名截止=2027-06-16T20:00+14:00; 投稿截止=2027-07-01T00:30+14:00",
        "gold": "2027-06-30T20:30:00+10:00",
        "basis": "七月一日零点三十分减十四小时跨回六月末。",
        "baseline": "2027-06-30T20:30:00+10:00",
        "previous": "2027-06-30T20:30:00+10:00",
        "rule": "2027-06-30T20:30:00+10:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "year-turn",
        "title": "年末小曲",
        "timeline": "submit by=2027-12-31T22:10-03:30; awards=2028-01-17T10:00Z",
        "gold": "2028-01-01T12:40:00+11:00",
        "basis": "当地年末二十二点十分加三小时三十分后跨入下一年。",
        "baseline": "2028-01-17T21:00:00+11:00",
        "previous": "2028-01-01T12:40:00+11:00",
        "rule": "2028-01-01T12:40:00+11:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "bare-local",
        "title": "沙丘拼贴",
        "timeline": "registration closes=2027-08-09T10:00Z; submit by=2027-08-27T17:20",
        "gold": null,
        "basis": "仅报名时刻有时区，无法唯一换算投稿时刻。",
        "baseline": null,
        "previous": null,
        "rule": null,
        "reason": "缺少明确的时区偏移量。"
      },
      {
        "id": "leap-shift",
        "title": "闰月纸花",
        "timeline": "投稿截止=2028-03-01T07:00[Asia/Tokyo]; 公布名单=2028-03-10T14:00[Asia/Tokyo]",
        "gold": "2028-03-01T09:00:00+11:00",
        "basis": "东京快九小时，三月一日清晨换算后是闰年二月二十九日晚。",
        "baseline": "2028-03-10T16:00:00+11:00",
        "previous": "2028-03-01T09:00:00+11:00",
        "rule": "2028-03-01T09:00:00+11:00",
        "reason": "按投稿标签筛选，排除其他阶段。"
      },
      {
        "id": "zone-repair",
        "title": "回声短片",
        "timeline": "submit by=2027-10-03T14:25; corrected submission deadline=2027-10-03T14:25+02:00",
        "gold": "2027-10-03T23:25:00+11:00",
        "basis": "更正明确给出正两小时偏移，原值缺时区不影响最终换算。",
        "baseline": "2027-10-03T23:25:00+11:00",
        "previous": null,
        "rule": "2027-10-03T23:25:00+11:00",
        "reason": "采用明确更正的投稿截止时间。"
      },
      {
        "id": "same-fix",
        "title": "水纹灯具",
        "timeline": "投稿截止=2027-11-18T12:00Z; 更正后的投稿截止=2027-11-20T02:45+02:00; corrected submission deadline=2027-11-20T00:45Z",
        "gold": "2027-11-20T11:45:00+11:00",
        "basis": "两条更正换算后均为二十日零点四十五分，只有一个有效时刻。",
        "baseline": "2027-11-20T11:45:00+11:00",
        "previous": "2027-11-18T23:00:00+11:00",
        "rule": "2027-11-20T11:45:00+11:00",
        "reason": "全部更正换算为同一时刻，采用更正值。"
      },
      {
        "id": "no-submit",
        "title": "森林采样",
        "timeline": "报名截止=2027-03-18T20:00Z; 更正后的评审截止=2027-04-22T17:00Z; 公示开始=2027-04-25T09:00Z",
        "gold": null,
        "basis": "只列出报名、评审和公示，无法推断投稿截止。",
        "baseline": "2027-04-25T19:00:00+10:00",
        "previous": null,
        "rule": null,
        "reason": "找不到明确的投稿截止标签。"
      },
      {
        "id": "plain-clash",
        "title": "金砂字体",
        "timeline": "投稿截止=2027-08-08T12:00+08:00; submit by=2027-08-08T12:00Z",
        "gold": null,
        "basis": "两条未标更正的投稿截止相差八小时，无法选定其一。",
        "baseline": "2027-08-08T22:00:00+10:00",
        "previous": null,
        "rule": null,
        "reason": "多个投稿截止时间换算后互相冲突。"
      },
      {
        "id": "valley-fix",
        "title": "山谷画册",
        "timeline": "投稿截止=2027-09-24T12:00Z; 更正后的投稿截止=2027-09-27T04:05[Asia/Kathmandu]",
        "gold": "2027-09-27T08:20:00+10:00",
        "basis": "更正采用加德满都时间，二十七日四点零五分减五小时四十五分回到前一日。",
        "baseline": "2027-09-27T08:20:00+10:00",
        "previous": "2027-09-24T22:00:00+10:00",
        "rule": "2027-09-27T08:20:00+10:00",
        "reason": "采用明确更正的投稿截止时间。"
      },
      {
        "id": "judging-fix",
        "title": "织影短诗",
        "timeline": "投稿截止=2027-12-08T17:30; 评审截止=2027-12-11T19:30+01:00; 评审截止更正为=2027-12-13T19:30+01:00",
        "gold": null,
        "basis": "评审更正未补充投稿时区，投稿时间仍无法换算。",
        "baseline": "2027-12-14T05:30:00+11:00",
        "previous": null,
        "rule": null,
        "reason": "缺少明确的时区偏移量。"
      }
    ]
  }
};
