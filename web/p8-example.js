export const P8_EXAMPLE = {
  "format": "farlanders-module",
  "schema": 3,
  "id": "clockwork-workshop",
  "version": "1.0.0",
  "title": "发条工坊",
  "author": "Farlanders Studio",
  "description": "原创 P8 战术模组验收案例。",
  "world": "齿轮城的维修工坊。",
  "start": "workshop",
  "flags": [],
  "quests": [],
  "npcs": [
    {
      "id": "mira",
      "name": "米拉",
      "description": "维修师，请你帮助停下失控的木偶。"
    }
  ],
  "scenes": [
    {
      "id": "workshop",
      "title": "发条工坊",
      "location": "齿轮城",
      "text": "米拉请求你关闭失控的木偶。",
      "x": 28,
      "y": 50,
      "npcs": [
        "mira"
      ],
      "choices": [
        {
          "id": "return",
          "label": "返回米拉处",
          "to": "gate",
          "conditions": [],
          "effects": [],
          "result": "你返回维修师身边。"
        }
      ]
    },
    {
      "id": "gate",
      "title": "维修师门口",
      "location": "齿轮城",
      "text": "米拉正在等待消息。",
      "x": 72,
      "y": 50,
      "npcs": [
        "mira"
      ],
      "choices": []
    }
  ],
  "cartography": {
    "maps": [
      {
        "id": "workshop-map",
        "sceneId": "workshop",
        "title": "工坊平面图",
        "width": 10,
        "height": 8,
        "feetPerCell": 5,
        "blocked": [
          {
            "x": 4,
            "y": 1
          },
          {
            "x": 4,
            "y": 2
          },
          {
            "x": 4,
            "y": 4
          },
          {
            "x": 4,
            "y": 5
          },
          {
            "x": 4,
            "y": 6
          },
          {
            "x": 4,
            "y": 7
          }
        ],
        "heroSpawn": {
          "x": 1,
          "y": 3
        },
        "enemies": [
          {
            "templateId": "automaton",
            "cell": {
              "x": 7,
              "y": 3
            }
          }
        ],
        "source": {
          "document": "clockwork-workshop.pdf",
          "page": 2,
          "note": "人工标注障碍及出生点"
        },
        "image": {
          "mime": "image/png",
          "base64": "iVBORw0KGgoAAAANSUhEUgAAAyAAAAKACAIAAADreYtlAAAK+0lEQVR42u3cMYqzQACG4fHH21hpZRm0TiCNdXIKD+EhsjdY2K2VLa208j7/EQJBJJl5nhvMfM3LCGZD3wUAAPaThxDapk7nwOM0l1WRznnXZbOvfe1rX/va174H+6cxAQAEFgCAwAIAEFgAAAgsAACBBQAgsAAAEFgAAAILAEBgAQAgsAAABBYAgMACABBYAAAILAAAgQUAILAAABBYAAACCwBAYAEAILAAAAQWAIDAAgBAYAEACCwAAIEFACCwAAAQWAAAAgsAQGABACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAEBgAQAgsAAABBYAgMACAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAAgQUAgMACABBYAAAJyIa+cwsAADvKQwhlVaRz4HXZ2qZO57zjNNvXvva1r33ta9+D+UQIACCwAAAEFgBAUnJXANH4+f6L7ESX68mswCfyggUAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAAAEFgCAwAIAEFgAAAgsAACBBQAgsAAABBYAAAILAEBgAQAILAAABBYAgMACABBYAAAILAAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAPJW7AojG5XpyCQDvwAsWAIDAAgAQWAAAAgsAgNdlQ9+5BQCAHeUhhLap0znwOM1lVaRz3nXZ7Gtf+9rXvva178F8IgQAEFgAAAILACAp/uQO8fh6/EZ2otv9bFbgE3nBAgAQWAAAAgsAQGABACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAEBgAQAgsAAABBYAgMACAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAABBYAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAACeyl0BRON2P7sEgHfgBQsAQGABAAgsAACBBQDA67Kh79wCAMCO8hBCWRXpHHhdtrap0znvOM32ta997Wtf+9r3YD4RAgAILAAAgQUAILAAABBYAAACCwBAYAEAILAAAAQWAIDAAgBAYAEACCwAAIEFACCwAAAQWAAAAgsAQGABACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAEBgAQAgsAAABBYAgMACAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAAgsAAIEFACCwAABSkA195xYAAHaUhxDapk7nwOM0l1WRznnXZbOvfe1rX/va174H84kQAEBgAQAILACApOSuAKLx9fiN7ES3+9mswCfyggUAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAAAEFgCAwAIAEFgAAAgsAACBBQAgsAAABBYAAAILAEBgAQAILAAABBYAgMACABBYAAAILAAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAPJW7AojG7X52CQDvwAsWAIDAAgAQWAAAAgsAgNdlQ9+5BQCAHeUhhLIq0jnwumxtU6dz3nGa7Wtf+9rXvva178F8IgQAEFgAAAILACAp/uQO8fj5/ovsRJfryazAJ/KCBQAgsAAABBYAgMACAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAABBYAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAACCwAAIEFACCwAAAEFgAAAgsAQGABAAgsAAAEFgCAwAIAEFgAAAgsAACBBQAgsAAABBYAAAILAEBgAQAILAAABBYAgMACABBYAAA8lbsCiMblenIJAO/ACxYAgMACABBYAAACCwCA12VD37kFAIAd5SGEtqnTOfA4zWVVpHPeddnsa1/72te+9rXvwXwiBAAQWAAAAgsAICn+5A7x+Hr8Rnai2/1sVuATecECABBYAAACCwBAYAEAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAQGABACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAgMACAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAAAEFgCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAABBYAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAJ7KXQFE43Y/uwSAd+AFCwBAYAEACCwAAIEFAMDrsqHv3AIAwI7yEEJZFekceF22tqnTOe84zfa1r33ta1/72vdgPhECAAgsAACBBQCQFH9yh3j8fP9FdqLL9WRW4BN5wQIAEFgAAAILAEBgAQAgsAAABBYAgMACAEBgAQAILAAAgQUAgMACABBYAAACCwBAYAEAILAAAAQWAIDAAgBAYAEACCwAAIEFAIDAAgAQWAAAAgsAAIEFACCwAAAEFgCAwAIAQGABAAgsAACBBQCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAAgQUAgMACABBYAAACCwAAgQUAILAAAAQWAAACCwBAYAEACCwAAAQWAIDAAgAQWAAAAgsAAIEFACCwAAAEFgAAAgsAQGABAAgsAAAEFgCAwAIAEFgAAAILAACBBQAgsAAABBYAAAILAEBgAQAILAAAnspdAUTjcj25BIB34AULAEBgAQAILAAAgQUAwOv+A4xNBOM/8vfCAAAAAElFTkSuQmCC",
          "pixelWidth": 800,
          "pixelHeight": 640,
          "source": {
            "document": "clockwork-workshop.pdf",
            "page": 2,
            "note": "人工核对 10×8 格地图裁切范围"
          }
        }
      }
    ],
    "enemies": [
      {
        "id": "automaton",
        "name": "失控木偶",
        "hp": 9,
        "ac": 12,
        "initiative": 0,
        "speed": 30,
        "attack": {
          "bonus": 3,
          "count": 1,
          "sides": 4,
          "damageBonus": 1
        },
        "source": {
          "document": "clockwork-workshop.pdf",
          "page": 1,
          "note": "原创测试数值；先攻为验收配置"
        }
      }
    ]
  }
}
;
