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
