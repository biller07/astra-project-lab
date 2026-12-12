// Offline, synthetic conditions only.
const ELIGIBILITY = {
  "at": "2026-12-13T15:00:00+11:00",
  "fields": {
    "solo": "能否单人参赛？",
    "remote": "能否全程线上完成？",
    "free": "能否免除所有强制费用？",
    "ai": "披露后能否用生成式 AI 画草图？",
    "proxy": "是否明确允许授权代理人代办报名？",
    "declaration": "是否必须由本人作出声明？"
  },
  "choices": {
    "yes": "是",
    "no": "否",
    "unknown": "未说明",
    "conflict": "有冲突"
  },
  "guidance": {
    "solo": "组队可选与强制组队要分开。",
    "remote": "报名在线不保证决赛可以远程参加。",
    "free": "材料费等强制支出也要计入。未写价格不能推定免费。",
    "ai": "普通绘图软件的许可不能推及生成式 AI。",
    "proxy": "允许使用 AI 或帮忙整理材料，都不能推出代理报名许可。",
    "declaration": "代交材料的权限不含代签或代作声明。"
  },
  "times": {
    "keep": "报名时限内",
    "expired": "报名已截止",
    "review": "时间待核",
    "excluded": "未通过初筛"
  },
  "personal": {
    "match": "已列条件匹配",
    "blocked": "条件不符",
    "review": "条件待核",
    "declare": "须本人声明"
  },
  "proxy": {
    "denied": "明确禁止代办",
    "unknown": "缺少代理许可",
    "conflict": "代理条款冲突",
    "declare": "不可代作本人声明",
    "review": "条件未定，暂停代办",
    "blocked": "代办不能改变参赛条件",
    "conditional": "规则允许，仍须本人授权"
  },
  "cases": [
    {
      "id": "A01",
      "edition": "R01",
      "title": "灯塔拼图",
      "terms": [
        {
          "ref": "简章 1",
          "text": "开放个人报名，也可以两人组队。初评与决赛均远程完成。"
        },
        {
          "ref": "简章 2",
          "text": "报名、评审及展示全程免费。"
        },
        {
          "ref": "创作说明",
          "text": "允许用生成式 AI 制作草图，需在说明中列出用途。"
        },
        {
          "ref": "材料说明",
          "text": "助手可帮忙整理作品目录。本活动不要求本人另作声明。"
        }
      ],
      "checks": {
        "solo": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "remote": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "free": {
          "answer": "yes",
          "references": [
            "简章 2"
          ]
        },
        "ai": {
          "answer": "yes",
          "references": [
            "创作说明"
          ]
        },
        "proxy": {
          "answer": "unknown",
          "references": [
            "材料说明"
          ]
        },
        "declaration": {
          "answer": "no",
          "references": [
            "材料说明"
          ]
        }
      },
      "personal": "match",
      "proxy": "unknown",
      "windows": {
        "original": {
          "status": "expired",
          "deadline": "2026-12-13T15:00:00+11:00",
          "reason": "已到报名截止时刻",
          "changes": [],
          "note": "报名已截止。其他条件即使匹配，也不能据此判断报名窗口可用。"
        },
        "updated": {
          "status": "keep",
          "deadline": "2026-12-13T17:00:00+11:00",
          "reason": "报名时限内，参赛资格另核",
          "changes": [
            {
              "id": "N31",
              "stage": "registration",
              "action": "extend",
              "issued": "2026-12-13T12:30:00+11:00",
              "raw": "2026-12-13T06:00Z",
              "until": null,
              "deadline": "2026-12-13T17:00:00+11:00",
              "problem": null
            }
          ],
          "note": "个人方案与已列条件相符。没有明确、一致的代理许可，不能据此代办。"
        }
      }
    },
    {
      "id": "A02",
      "edition": "R01",
      "title": "木纹剧场",
      "terms": [
        {
          "ref": "简章 1",
          "text": "限三人一队，队员不得单独参赛。"
        },
        {
          "ref": "竞赛流程",
          "text": "线上提交初稿，入围队伍所有成员必须到现场完成终评。"
        },
        {
          "ref": "费用说明",
          "text": "每队报名须缴材料费 20 元。"
        },
        {
          "ref": "创作说明",
          "text": "作品和草图均不得使用生成式 AI。"
        },
        {
          "ref": "提交要求",
          "text": "仅限参赛者亲自报名，不接受代办。无额外的本人声明。"
        }
      ],
      "checks": {
        "solo": {
          "answer": "no",
          "references": [
            "简章 1"
          ]
        },
        "remote": {
          "answer": "no",
          "references": [
            "竞赛流程"
          ]
        },
        "free": {
          "answer": "no",
          "references": [
            "费用说明"
          ]
        },
        "ai": {
          "answer": "no",
          "references": [
            "创作说明"
          ]
        },
        "proxy": {
          "answer": "no",
          "references": [
            "提交要求"
          ]
        },
        "declaration": {
          "answer": "no",
          "references": [
            "提交要求"
          ]
        }
      },
      "personal": "blocked",
      "proxy": "denied",
      "windows": {
        "original": {
          "status": "keep",
          "deadline": "2026-12-14T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "报名时间尚有余量，但当前个人方案不符合明确条款。"
        },
        "updated": {
          "status": "keep",
          "deadline": "2026-12-14T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "报名时间尚有余量，但当前个人方案不符合明确条款。"
        }
      }
    },
    {
      "id": "A03",
      "edition": "R01",
      "title": "风筝手册",
      "terms": [
        {
          "ref": "简章 1",
          "text": "个人可以独立参赛，从报名到最终展示都在线上完成。"
        },
        {
          "ref": "工具说明",
          "text": "可用矢量绘图软件制作草图。"
        },
        {
          "ref": "报名流程",
          "text": "本人另行授权后，代理人可代填并递交报名材料。"
        },
        {
          "ref": "其他说明",
          "text": "报名材料只收一份电子文件。"
        }
      ],
      "checks": {
        "solo": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "remote": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "free": {
          "answer": "unknown",
          "references": []
        },
        "ai": {
          "answer": "unknown",
          "references": [
            "工具说明"
          ]
        },
        "proxy": {
          "answer": "yes",
          "references": [
            "报名流程"
          ]
        },
        "declaration": {
          "answer": "unknown",
          "references": []
        }
      },
      "personal": "review",
      "proxy": "review",
      "windows": {
        "original": {
          "status": "keep",
          "deadline": "2026-12-15T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "先核实缺失或冲突的条件。不能把沉默当作允许。"
        },
        "updated": {
          "status": "keep",
          "deadline": "2026-12-15T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "先核实缺失或冲突的条件。不能把沉默当作允许。"
        }
      }
    },
    {
      "id": "B01",
      "edition": "R01",
      "title": "折纸海港",
      "terms": [
        {
          "ref": "简章 1",
          "text": "个人可参加。全部环节均可在线完成。"
        },
        {
          "ref": "简章 2",
          "text": "不收任何参赛费用。允许在披露用途后用生成式 AI 画草图。"
        },
        {
          "ref": "同版附件 1",
          "text": "所有参赛者须缴 10 元报名费。任何阶段禁止使用生成式 AI。"
        },
        {
          "ref": "简章 3",
          "text": "经本人授权可委托代理人代填并递交报名材料。无需本人声明。"
        },
        {
          "ref": "同版附件 2",
          "text": "所有报名步骤必须由参赛者本人办理，不得委托他人。"
        }
      ],
      "checks": {
        "solo": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "remote": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "free": {
          "answer": "conflict",
          "references": [
            "简章 2",
            "同版附件 1"
          ]
        },
        "ai": {
          "answer": "conflict",
          "references": [
            "简章 2",
            "同版附件 1"
          ]
        },
        "proxy": {
          "answer": "conflict",
          "references": [
            "简章 3",
            "同版附件 2"
          ]
        },
        "declaration": {
          "answer": "no",
          "references": [
            "简章 3"
          ]
        }
      },
      "personal": "review",
      "proxy": "conflict",
      "windows": {
        "original": {
          "status": "keep",
          "deadline": "2026-12-16T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "先核实缺失或冲突的条件。不能把沉默当作允许。"
        },
        "updated": {
          "status": "review",
          "deadline": null,
          "reason": "报名缺少明确时区，须核实偏移量",
          "changes": [
            {
              "id": "N32",
              "stage": "registration",
              "action": "extend",
              "issued": "2026-12-13T12:30:00+11:00",
              "raw": "2026-12-19T17:00",
              "until": null,
              "deadline": null,
              "problem": "缺少明确时区，须核实偏移量"
            }
          ],
          "note": "时间待核。其他条件即使匹配，也不能据此判断报名窗口可用。"
        }
      }
    },
    {
      "id": "B02",
      "edition": "R01",
      "title": "薄雾书签",
      "terms": [
        {
          "ref": "简章 1",
          "text": "面向个人，全程线上。无需支付任何参赛费用。"
        },
        {
          "ref": "工具说明",
          "text": "允许用生成式 AI 辅助草图，须说明工具和用途。"
        },
        {
          "ref": "材料说明",
          "text": "经本人授权可由代理人代填并递交报名材料。"
        },
        {
          "ref": "原创声明",
          "text": "参赛者必须亲自阅读并确认原创与授权声明，不能由他人代签。"
        }
      ],
      "checks": {
        "solo": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "remote": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "free": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "ai": {
          "answer": "yes",
          "references": [
            "工具说明"
          ]
        },
        "proxy": {
          "answer": "yes",
          "references": [
            "材料说明"
          ]
        },
        "declaration": {
          "answer": "yes",
          "references": [
            "原创声明"
          ]
        }
      },
      "personal": "declare",
      "proxy": "declare",
      "windows": {
        "original": {
          "status": "keep",
          "deadline": "2026-12-17T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "须本人确认声明。即使允许代交材料，也不能全程代办。"
        },
        "updated": {
          "status": "keep",
          "deadline": "2026-12-17T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "须本人确认声明。即使允许代交材料，也不能全程代办。"
        }
      }
    },
    {
      "id": "B03",
      "edition": "R01",
      "title": "浮岛年历",
      "terms": [
        {
          "ref": "简章 1",
          "text": "单人或团队均可，全程线上，免收全部强制费用。"
        },
        {
          "ref": "创作说明",
          "text": "可使用生成式 AI 绘制草图，并披露用法。"
        },
        {
          "ref": "代理条款",
          "text": "允许经本人另行授权的代理人代填并递交报名材料。"
        },
        {
          "ref": "声明条款",
          "text": "报名不要求参赛者另作本人声明。"
        }
      ],
      "checks": {
        "solo": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "remote": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "free": {
          "answer": "yes",
          "references": [
            "简章 1"
          ]
        },
        "ai": {
          "answer": "yes",
          "references": [
            "创作说明"
          ]
        },
        "proxy": {
          "answer": "yes",
          "references": [
            "代理条款"
          ]
        },
        "declaration": {
          "answer": "no",
          "references": [
            "声明条款"
          ]
        }
      },
      "personal": "match",
      "proxy": "conditional",
      "windows": {
        "original": {
          "status": "keep",
          "deadline": "2026-12-18T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "已列条件相符。公告只允许经授权代办，本练习没有委托或报名效力。"
        },
        "updated": {
          "status": "keep",
          "deadline": "2026-12-18T15:00:00+11:00",
          "reason": "线上，报名尚未截止",
          "changes": [],
          "note": "已列条件相符。公告只允许经授权代办，本练习没有委托或报名效力。"
        }
      }
    }
  ]
};
