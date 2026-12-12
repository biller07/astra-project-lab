// Derived from synthetic fixtures by build_demo.py.
const DATA = {
  "now": "2026-12-13T12:00:00+11:00",
  "zone": "Australia/Melbourne",
  "rows": [
    {
      "id": "A01",
      "title": "潮汐档案",
      "source": "云帆",
      "format": "RSS",
      "mode": "online",
      "deadline": "2026-12-13T15:30:00+11:00",
      "status": "keep",
      "reason": "线上，报名尚未截止"
    },
    {
      "id": "A02",
      "title": "栖木造物节",
      "source": "云帆",
      "format": "RSS",
      "mode": "online",
      "deadline": "2026-12-15T21:00:00+11:00",
      "status": "keep",
      "reason": "线上，报名尚未截止"
    },
    {
      "id": "A03",
      "title": "纸上星轨",
      "source": "云帆",
      "format": "RSS",
      "mode": "online",
      "deadline": "2026-12-20T09:00:00+11:00",
      "status": "keep",
      "reason": "线上，报名尚未截止"
    },
    {
      "id": "A04",
      "title": "黄昏图鉴",
      "source": "云帆",
      "format": "RSS",
      "mode": "online",
      "deadline": "2026-12-13T12:00:00+11:00",
      "status": "expired",
      "reason": "已到报名截止时刻"
    },
    {
      "id": "A05",
      "title": "雨林微光",
      "source": "云帆",
      "format": "RSS",
      "mode": "unknown",
      "deadline": "2026-12-16T12:00:00+11:00",
      "status": "excluded",
      "reason": "未明确标注线上"
    },
    {
      "id": "B01",
      "title": "雾岛地图赛",
      "source": "追光",
      "format": "RSS",
      "mode": "online",
      "deadline": "2026-12-18",
      "status": "review",
      "reason": "仅有日期，时区待核"
    },
    {
      "id": "B02",
      "title": "月面电台",
      "source": "追光",
      "format": "RSS",
      "mode": "offline",
      "deadline": "2026-12-16",
      "status": "excluded",
      "reason": "仅限线下"
    },
    {
      "id": "B03",
      "title": "无声剧场",
      "source": "追光",
      "format": "RSS",
      "mode": "online",
      "deadline": "2026-12-16",
      "status": "review",
      "reason": "不同来源的截止时间冲突"
    },
    {
      "id": "B04",
      "title": "逆风信标",
      "source": "追光",
      "format": "RSS",
      "mode": "online",
      "deadline": null,
      "status": "review",
      "reason": "未找到可靠截止日期"
    },
    {
      "id": "C01",
      "title": "无声剧场",
      "source": "追光",
      "format": "ICS",
      "mode": "online",
      "deadline": "2026-12-17",
      "status": "merged",
      "reason": "同一链接，归入 B03",
      "merged_into": "B03"
    },
    {
      "id": "C02",
      "title": "纸上星轨",
      "source": "追光",
      "format": "ICS",
      "mode": "online",
      "deadline": "2026-12-20",
      "status": "merged",
      "reason": "同一链接，归入 A03",
      "merged_into": "A03"
    }
  ]
};
const REPLAY = [{"now":"2026-12-13T12:00:00+11:00","label":"原始订阅","focus":"A01","changes":[]},{"now":"2026-12-13T12:15:00+11:00","label":"公布交稿","focus":"A01","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T15:30:00+11:00","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-16T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":null},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":null,"deadline":"2026-12-16T09:00:00+11:00","problem":null}]}]},{"now":"2026-12-13T12:30:00+11:00","label":"报名延期","focus":"A01","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-16T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":null,"deadline":"2026-12-16T09:00:00+11:00","problem":null},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null}]}]},{"now":"2026-12-13T13:00:00+11:00","label":"报名缺时区","focus":"A02","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-16T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":null,"deadline":"2026-12-16T09:00:00+11:00","problem":null},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null}]},{"id":"A02","title":"栖木造物节","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名缺少明确时区，须核实偏移量","source_deadline":"2026-12-15T21:00:00+11:00","submission":null,"history":[{"id":"A02","stage":"registration","action":"source","issued":null,"raw":"2026-12-15T21:00:00+11:00","until":"2026-12-13T13:00:00+11:00","replaced_by":["N03"]},{"id":"N03","stage":"registration","action":"correct","issued":"2026-12-13T13:00:00+11:00","raw":"2026-12-16T18:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]}]},{"now":"2026-12-13T13:15:00+11:00","label":"撤回报名","focus":"A03","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-16T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":null,"deadline":"2026-12-16T09:00:00+11:00","problem":null},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null}]},{"id":"A02","title":"栖木造物节","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名缺少明确时区，须核实偏移量","source_deadline":"2026-12-15T21:00:00+11:00","submission":null,"history":[{"id":"A02","stage":"registration","action":"source","issued":null,"raw":"2026-12-15T21:00:00+11:00","until":"2026-12-13T13:00:00+11:00","replaced_by":["N03"]},{"id":"N03","stage":"registration","action":"correct","issued":"2026-12-13T13:00:00+11:00","raw":"2026-12-16T18:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]},{"id":"A03","title":"纸上星轨","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名已撤回，旧截止失效","source_deadline":"2026-12-20T09:00:00+11:00","submission":null,"history":[{"id":"A03","stage":"registration","action":"source","issued":null,"raw":"2026-12-20T09:00:00+11:00","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"C02","stage":"registration","action":"source","issued":null,"raw":"2026-12-20","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"N04","stage":"registration","action":"withdraw","issued":"2026-12-13T13:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C02","title":"纸上星轨","source":"追光","format":"ICS","mode":"online","deadline":null,"status":"merged","reason":"同一链接，归入 A03，原日期于 2026-12-13T13:15:00+11:00 失效","merged_into":"A03","source_deadline":"2026-12-20"}]},{"now":"2026-12-13T13:30:00+11:00","label":"交稿缺时区","focus":"A01","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"review","reason":"交稿缺少明确时区，须核实偏移量","source_deadline":"2026-12-13T15:30:00+11:00","submission":null,"history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":"2026-12-13T13:30:00+11:00","deadline":"2026-12-16T09:00:00+11:00","problem":null,"replaced_by":["N05"]},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null},{"id":"N05","stage":"submission","action":"correct","issued":"2026-12-13T13:30:00+11:00","raw":"2026-12-16T22:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]},{"id":"A02","title":"栖木造物节","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名缺少明确时区，须核实偏移量","source_deadline":"2026-12-15T21:00:00+11:00","submission":null,"history":[{"id":"A02","stage":"registration","action":"source","issued":null,"raw":"2026-12-15T21:00:00+11:00","until":"2026-12-13T13:00:00+11:00","replaced_by":["N03"]},{"id":"N03","stage":"registration","action":"correct","issued":"2026-12-13T13:00:00+11:00","raw":"2026-12-16T18:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]},{"id":"A03","title":"纸上星轨","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名已撤回，旧截止失效","source_deadline":"2026-12-20T09:00:00+11:00","submission":null,"history":[{"id":"A03","stage":"registration","action":"source","issued":null,"raw":"2026-12-20T09:00:00+11:00","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"C02","stage":"registration","action":"source","issued":null,"raw":"2026-12-20","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"N04","stage":"registration","action":"withdraw","issued":"2026-12-13T13:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C02","title":"纸上星轨","source":"追光","format":"ICS","mode":"online","deadline":null,"status":"merged","reason":"同一链接，归入 A03，原日期于 2026-12-13T13:15:00+11:00 失效","merged_into":"A03","source_deadline":"2026-12-20"}]},{"now":"2026-12-13T14:00:00+11:00","label":"补齐时区","focus":"A01","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-17T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":"2026-12-13T13:30:00+11:00","deadline":"2026-12-16T09:00:00+11:00","problem":null,"replaced_by":["N05"]},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null},{"id":"N05","stage":"submission","action":"correct","issued":"2026-12-13T13:30:00+11:00","raw":"2026-12-16T22:00","until":"2026-12-13T14:00:00+11:00","deadline":null,"problem":"缺少明确时区，须核实偏移量","replaced_by":["N06"]},{"id":"N06","stage":"submission","action":"correct","issued":"2026-12-13T14:00:00+11:00","raw":"2026-12-16T22:00Z","until":null,"deadline":"2026-12-17T09:00:00+11:00","problem":null}]},{"id":"A02","title":"栖木造物节","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名缺少明确时区，须核实偏移量","source_deadline":"2026-12-15T21:00:00+11:00","submission":null,"history":[{"id":"A02","stage":"registration","action":"source","issued":null,"raw":"2026-12-15T21:00:00+11:00","until":"2026-12-13T13:00:00+11:00","replaced_by":["N03"]},{"id":"N03","stage":"registration","action":"correct","issued":"2026-12-13T13:00:00+11:00","raw":"2026-12-16T18:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]},{"id":"A03","title":"纸上星轨","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名已撤回，旧截止失效","source_deadline":"2026-12-20T09:00:00+11:00","submission":null,"history":[{"id":"A03","stage":"registration","action":"source","issued":null,"raw":"2026-12-20T09:00:00+11:00","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"C02","stage":"registration","action":"source","issued":null,"raw":"2026-12-20","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"N04","stage":"registration","action":"withdraw","issued":"2026-12-13T13:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C02","title":"纸上星轨","source":"追光","format":"ICS","mode":"online","deadline":null,"status":"merged","reason":"同一链接，归入 A03，原日期于 2026-12-13T13:15:00+11:00 失效","merged_into":"A03","source_deadline":"2026-12-20"}]},{"now":"2026-12-13T15:30:00+11:00","label":"原截止点","focus":"A01","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-17T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":"2026-12-13T13:30:00+11:00","deadline":"2026-12-16T09:00:00+11:00","problem":null,"replaced_by":["N05"]},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null},{"id":"N05","stage":"submission","action":"correct","issued":"2026-12-13T13:30:00+11:00","raw":"2026-12-16T22:00","until":"2026-12-13T14:00:00+11:00","deadline":null,"problem":"缺少明确时区，须核实偏移量","replaced_by":["N06"]},{"id":"N06","stage":"submission","action":"correct","issued":"2026-12-13T14:00:00+11:00","raw":"2026-12-16T22:00Z","until":null,"deadline":"2026-12-17T09:00:00+11:00","problem":null}]},{"id":"A02","title":"栖木造物节","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名缺少明确时区，须核实偏移量","source_deadline":"2026-12-15T21:00:00+11:00","submission":null,"history":[{"id":"A02","stage":"registration","action":"source","issued":null,"raw":"2026-12-15T21:00:00+11:00","until":"2026-12-13T13:00:00+11:00","replaced_by":["N03"]},{"id":"N03","stage":"registration","action":"correct","issued":"2026-12-13T13:00:00+11:00","raw":"2026-12-16T18:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]},{"id":"A03","title":"纸上星轨","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名已撤回，旧截止失效","source_deadline":"2026-12-20T09:00:00+11:00","submission":null,"history":[{"id":"A03","stage":"registration","action":"source","issued":null,"raw":"2026-12-20T09:00:00+11:00","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"C02","stage":"registration","action":"source","issued":null,"raw":"2026-12-20","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"N04","stage":"registration","action":"withdraw","issued":"2026-12-13T13:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C02","title":"纸上星轨","source":"追光","format":"ICS","mode":"online","deadline":null,"status":"merged","reason":"同一链接，归入 A03，原日期于 2026-12-13T13:15:00+11:00 失效","merged_into":"A03","source_deadline":"2026-12-20"}]},{"now":"2026-12-13T17:00:00+11:00","label":"新截止点","focus":"A01","changes":[{"id":"A01","title":"潮汐档案","source":"云帆","format":"RSS","mode":"online","deadline":"2026-12-13T17:00:00+11:00","status":"expired","reason":"已到报名截止时刻","source_deadline":"2026-12-13T15:30:00+11:00","submission":"2026-12-17T09:00:00+11:00","history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2026-12-13T15:30:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N02"]},{"id":"N01","stage":"submission","action":"announce","issued":"2026-12-13T12:15:00+11:00","raw":"2026-12-15T22:00Z","until":"2026-12-13T13:30:00+11:00","deadline":"2026-12-16T09:00:00+11:00","problem":null,"replaced_by":["N05"]},{"id":"N02","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2026-12-13T06:00Z","until":null,"deadline":"2026-12-13T17:00:00+11:00","problem":null},{"id":"N05","stage":"submission","action":"correct","issued":"2026-12-13T13:30:00+11:00","raw":"2026-12-16T22:00","until":"2026-12-13T14:00:00+11:00","deadline":null,"problem":"缺少明确时区，须核实偏移量","replaced_by":["N06"]},{"id":"N06","stage":"submission","action":"correct","issued":"2026-12-13T14:00:00+11:00","raw":"2026-12-16T22:00Z","until":null,"deadline":"2026-12-17T09:00:00+11:00","problem":null}]},{"id":"A02","title":"栖木造物节","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名缺少明确时区，须核实偏移量","source_deadline":"2026-12-15T21:00:00+11:00","submission":null,"history":[{"id":"A02","stage":"registration","action":"source","issued":null,"raw":"2026-12-15T21:00:00+11:00","until":"2026-12-13T13:00:00+11:00","replaced_by":["N03"]},{"id":"N03","stage":"registration","action":"correct","issued":"2026-12-13T13:00:00+11:00","raw":"2026-12-16T18:00","until":null,"deadline":null,"problem":"缺少明确时区，须核实偏移量"}]},{"id":"A03","title":"纸上星轨","source":"云帆","format":"RSS","mode":"online","deadline":null,"status":"review","reason":"报名已撤回，旧截止失效","source_deadline":"2026-12-20T09:00:00+11:00","submission":null,"history":[{"id":"A03","stage":"registration","action":"source","issued":null,"raw":"2026-12-20T09:00:00+11:00","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"C02","stage":"registration","action":"source","issued":null,"raw":"2026-12-20","until":"2026-12-13T13:15:00+11:00","replaced_by":["N04"]},{"id":"N04","stage":"registration","action":"withdraw","issued":"2026-12-13T13:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C02","title":"纸上星轨","source":"追光","format":"ICS","mode":"online","deadline":null,"status":"merged","reason":"同一链接，归入 A03，原日期于 2026-12-13T13:15:00+11:00 失效","merged_into":"A03","source_deadline":"2026-12-20"}]}];
const EDITIONS = [{"now":"2026-12-13T12:15:00+11:00","zone":"Australia/Melbourne","rows":[{"id":"A01","title":"灯影地图 · 第八届","source":"云帆","format":"RSS","mode":"online","deadline":"2027-01-07T09:00:00+11:00","edition":"R08","status":"keep","reason":"线上，报名尚未截止"},{"id":"B01","title":"灯影地图 · 第七届","source":"追光","format":"RSS","mode":"online","deadline":null,"edition":"R07","status":"review","reason":"报名已撤回，旧截止失效","source_deadline":null,"submission":null,"history":[{"id":"B01","stage":"registration","action":"source","issued":null,"raw":null,"until":"2026-12-13T12:15:00+11:00","replaced_by":["N81"]},{"id":"N81","stage":"registration","action":"withdraw","issued":"2026-12-13T12:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C01","title":"灯影地图 · 第八届","source":"追光","format":"ICS","mode":"online","deadline":"2027-01-07","edition":"R08","status":"merged","reason":"同一链接、同届，归入 A01","merged_into":"A01"}]},{"now":"2026-12-13T12:15:00+11:00","zone":"Australia/Melbourne","rows":[{"id":"A01","title":"灯影地图 · 第八届","source":"云帆","format":"RSS","mode":"online","deadline":null,"edition":"R08","status":"review","reason":"N81 公告缺届次，不能判定影响范围","source_deadline":"2027-01-07T09:00:00+11:00"},{"id":"B01","title":"灯影地图 · 第七届","source":"追光","format":"RSS","mode":"online","deadline":null,"edition":"R07","status":"review","reason":"N81 公告缺届次，不能判定影响范围","source_deadline":null},{"id":"C01","title":"灯影地图 · 第八届","source":"追光","format":"ICS","mode":"online","deadline":"2027-01-07","edition":"R08","status":"merged","reason":"同一链接、同届，归入 A01","merged_into":"A01"}],"unresolved_notices":[{"id":"N81","edition":null,"issued":"2026-12-13T12:15:00+11:00","action":"withdraw","stage":"registration","raw":null,"reason":"公告缺届次，未应用"}]},{"now":"2026-12-13T12:30:00+11:00","zone":"Australia/Melbourne","rows":[{"id":"A01","title":"灯影地图 · 第八届","source":"云帆","format":"RSS","mode":"online","deadline":"2027-01-09T09:00:00+11:00","edition":"R08","status":"keep","reason":"报名时限内，参赛资格另核","source_deadline":"2027-01-07T09:00:00+11:00","submission":null,"history":[{"id":"A01","stage":"registration","action":"source","issued":null,"raw":"2027-01-07T09:00:00+11:00","until":"2026-12-13T12:30:00+11:00","replaced_by":["N82"]},{"id":"C01","stage":"registration","action":"source","issued":null,"raw":"2027-01-07","until":"2026-12-13T12:30:00+11:00","replaced_by":["N82"]},{"id":"N82","stage":"registration","action":"extend","issued":"2026-12-13T12:30:00+11:00","raw":"2027-01-08T22:00Z","until":null,"deadline":"2027-01-09T09:00:00+11:00","problem":null}]},{"id":"B01","title":"灯影地图 · 第七届","source":"追光","format":"RSS","mode":"online","deadline":null,"edition":"R07","status":"review","reason":"报名已撤回，旧截止失效","source_deadline":null,"submission":null,"history":[{"id":"B01","stage":"registration","action":"source","issued":null,"raw":null,"until":"2026-12-13T12:15:00+11:00","replaced_by":["N81"]},{"id":"N81","stage":"registration","action":"withdraw","issued":"2026-12-13T12:15:00+11:00","raw":null,"until":null,"deadline":null,"problem":"已撤回，旧截止失效"}]},{"id":"C01","title":"灯影地图 · 第八届","source":"追光","format":"ICS","mode":"online","deadline":null,"edition":"R08","status":"merged","reason":"同一链接、同届，归入 A01，原日期于 2026-12-13T12:30:00+11:00 失效","merged_into":"A01","source_deadline":"2027-01-07"}]}];
