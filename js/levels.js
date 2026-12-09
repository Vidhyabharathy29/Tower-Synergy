/* ==========================================================================
   TOWER SYNERGY - Level Definitions & Maps (js/levels.js)
   Contains exactly 4 handcrafted levels with unique maps, themes, and waves.
   ========================================================================== */
(function (global) {
  'use strict';
  const GRID_COLS = 14;
  const GRID_ROWS = 9;
  const TILE_SIZE = 64;
  const THEMES = {
    forest: {
      grassA: '#234f2e',
      grassB: '#285934',
      grassAccent: '#30693e',
      pathFill: '#b89463',
      pathEdge: '#7c5d36',
      pathPattern: '#a68252',
      baseColor: '#38bdf8',
      propType: 'tree',
      bgGlow: 'rgba(52, 211, 153, 0.14)'
    },
    desert: {
      grassA: '#b47b38',
      grassB: '#c28840',
      grassAccent: '#d2974d',
      pathFill: '#e8c488',
      pathEdge: '#8a5a24',
      pathPattern: '#dab374',
      baseColor: '#fbbf24',
      propType: 'palm',
      bgGlow: 'rgba(245, 158, 11, 0.16)'
    },
    frozen: {
      grassA: '#2a4a69',
      grassB: '#325678',
      grassAccent: '#3e688f',
      pathFill: '#b9d8ee',
      pathEdge: '#4a7091',
      pathPattern: '#a4cae6',
      baseColor: '#7dd3fc',
      propType: 'crystal',
      bgGlow: 'rgba(56, 189, 248, 0.18)'
    },

    dark: {
      grassA: '#1d1628',
      grassB: '#241b31',
      grassAccent: '#2e223f',
      pathFill: '#473144',
      pathEdge: '#9f1239',
      pathPattern: '#3a2638',
      baseColor: '#c084fc',
      propType: 'obsidian',
      bgGlow: 'rgba(225, 29, 72, 0.18)'
    }
  };
  /**
   * Helper to expand axis-aligned waypoint corners into occupied grid cells.
   */
  function computePathCells(paths) {
    const occupied = new Set();
    for (const path of paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const [c1, r1] = path[i];
        const [c2, r2] = path[i + 1];
        const dc = Math.sign(c2 - c1);
        const dr = Math.sign(r2 - r1);
        let c = c1;
        let r = r1;
        occupied.add(`${c},${r}`);
        while (c !== c2 || r !== r2) {
          c += dc;
          r += dr;
          occupied.add(`${c},${r}`);
        }
      }
    }
    return occupied;
  }
  /**
   * Convert grid waypoint list to pixel coordinates at tile centers.
   */
  function toPixelPath(waypoints) {
    return waypoints.map(([c, r], idx) => {
      let x = c * TILE_SIZE + TILE_SIZE / 2;
      let y = r * TILE_SIZE + TILE_SIZE / 2;
      // Slightly offset spawn edge off-canvas so enemies march in smoothly
      if (idx === 0) {
        if (c === 0) x -= TILE_SIZE * 0.55;
        else if (c === GRID_COLS - 1) x += TILE_SIZE * 0.55;
      }
      return { x, y, c, r };
    });
  }
  const LEVELS = [
    {
      id: 1,
      name: 'Forest Outpost',
      subtitle: 'Beginner-friendly woodland defense. Learn placement, upgrades & basic synergies.',
      difficulty: 'Easy',
      themeKey: 'forest',
      themeClass: 'theme-forest',
      emoji: '🌲',
      startCoins: 240,
      baseHp: 20,
      basePos: [12, 3],
      paths: [
        [
          [0, 2],
          [4, 2],
          [4, 6],
          [9, 6],
          [9, 3],
          [12, 3]
        ]
      ],
      obstacles: [
        [1, 0], [6, 1], [11, 0], [1, 7], [6, 8], [12, 7], [2, 4]
      ],
      waves: [
        {
          groups: [{ type: 'basic', count: 6, interval: 1.05, pathIndex: 0 }]
        },
        {
          groups: [
            { type: 'basic', count: 6, interval: 0.9, pathIndex: 0 },
            { type: 'fast', count: 3, interval: 0.75, pathIndex: 0, delay: 1.5 }
          ]
        },
        {
          groups: [
            { type: 'basic', count: 7, interval: 0.85, pathIndex: 0 },
            { type: 'fast', count: 5, interval: 0.65, pathIndex: 0, delay: 1.2 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 3, interval: 1.6, pathIndex: 0 },
            { type: 'basic', count: 8, interval: 0.75, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 4, interval: 1.4, pathIndex: 0 },
            { type: 'fast', count: 8, interval: 0.55, pathIndex: 0, delay: 1.2 },
            { type: 'basic', count: 6, interval: 0.7, pathIndex: 0, delay: 1.0 }
          ]
        }
      ]
    },
    {
      id: 2,
      name: 'Desert Fortress',
      subtitle: 'Faster raiders and armoured sandstone golems with tighter starting gold.',
      difficulty: 'Normal',
      themeKey: 'desert',
      themeClass: 'theme-desert',
      emoji: '🏜️',
      startCoins: 190,
      baseHp: 20,
      basePos: [12, 6],
      paths: [
        [
          [0, 1],
          [3, 1],
          [3, 7],
          [7, 7],
          [7, 2],
          [10, 2],
          [10, 6],
          [12, 6]
        ]
      ],
      obstacles: [
        [1, 4], [5, 0], [5, 4], [9, 0], [12, 2], [1, 8], [8, 8]
      ],
      waves: [
        {
          groups: [
            { type: 'basic', count: 8, interval: 0.85, pathIndex: 0 },
            { type: 'fast', count: 4, interval: 0.65, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'fast', count: 9, interval: 0.55, pathIndex: 0 },
            { type: 'basic', count: 6, interval: 0.75, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 3, interval: 1.5, pathIndex: 0 },
            { type: 'basic', count: 8, interval: 0.75, pathIndex: 0, delay: 1.2 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 4, interval: 1.35, pathIndex: 0 },
            { type: 'fast', count: 10, interval: 0.5, pathIndex: 0, delay: 1.2 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 5, interval: 1.3, pathIndex: 0 },
            { type: 'fast', count: 8, interval: 0.5, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 5, interval: 1.2, pathIndex: 0 },
            { type: 'armoured', count: 5, interval: 1.2, pathIndex: 0, delay: 1.2 },
            { type: 'fast', count: 8, interval: 0.48, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 7, interval: 1.05, pathIndex: 0 },
            { type: 'heavy', count: 6, interval: 1.1, pathIndex: 0, delay: 1.5 },
            { type: 'fast', count: 12, interval: 0.42, pathIndex: 0, delay: 1.0 }
          ]
        }
      ]
    },
    {
      id: 3,
      name: 'Frozen Kingdom',
      subtitle: 'Dual glacial lanes converge on your keep. Ice & Cannon synergies are essential.',
      difficulty: 'Hard',
      themeKey: 'frozen',
      themeClass: 'theme-frozen',
      emoji: '❄️',
      startCoins: 210,
      baseHp: 20,
      basePos: [12, 4],
      paths: [
        [
          [0, 1],
          [5, 1],
          [5, 3],
          [9, 3],
          [9, 4],
          [12, 4]
        ],
        [
          [0, 7],
          [4, 7],
          [4, 5],
          [9, 5],
          [9, 4],
          [12, 4]
        ]
      ],
      obstacles: [
        [2, 4], [7, 0], [7, 8], [11, 1], [11, 7], [1, 3], [1, 5]
      ],
      waves: [
        {
          groups: [
            { type: 'basic', count: 7, interval: 0.8, pathIndex: 0 },
            { type: 'basic', count: 7, interval: 0.8, pathIndex: 1, delay: 0.4 }
          ]
        },
        {
          groups: [
            { type: 'fast', count: 8, interval: 0.55, pathIndex: 0 },
            { type: 'fast', count: 8, interval: 0.55, pathIndex: 1, delay: 0.5 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 4, interval: 1.3, pathIndex: 0 },
            { type: 'heavy', count: 4, interval: 1.3, pathIndex: 1, delay: 0.5 }
          ]
        },
        {
          groups: [
            { type: 'basic', count: 10, interval: 0.65, pathIndex: 0 },
            { type: 'armoured', count: 5, interval: 1.1, pathIndex: 1, delay: 0.6 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 6, interval: 1.1, pathIndex: 0 },
            { type: 'fast', count: 12, interval: 0.45, pathIndex: 1, delay: 0.8 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 6, interval: 1.0, pathIndex: 0 },
            { type: 'armoured', count: 6, interval: 1.0, pathIndex: 1, delay: 0.5 },
            { type: 'fast', count: 10, interval: 0.45, pathIndex: 0, delay: 1.2 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 7, interval: 1.0, pathIndex: 0 },
            { type: 'heavy', count: 7, interval: 1.0, pathIndex: 1, delay: 0.5 },
            { type: 'fast', count: 10, interval: 0.4, pathIndex: 1, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 8, interval: 0.9, pathIndex: 0 },
            { type: 'heavy', count: 7, interval: 0.95, pathIndex: 1, delay: 0.4 },
            { type: 'fast', count: 14, interval: 0.38, pathIndex: 0, delay: 1.2 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 10, interval: 0.85, pathIndex: 0 },
            { type: 'armoured', count: 10, interval: 0.85, pathIndex: 1, delay: 0.4 },
            { type: 'heavy', count: 8, interval: 0.95, pathIndex: 0, delay: 1.0 },
            { type: 'fast', count: 14, interval: 0.36, pathIndex: 1, delay: 1.0 }
          ]
        }
      ]
    },
    {
      id: 4,
      name: 'Dark Tower Siege',
      subtitle: 'Defend the central citadel against twin abyssal legions and the Final Boss.',
      difficulty: 'Extreme',
      themeKey: 'dark',
      themeClass: 'theme-dark',
      emoji: '🌋',
      startCoins: 230,
      baseHp: 20,
      basePos: [6, 4],
      paths: [
        [
          [0, 1],
          [11, 1],
          [11, 3],
          [6, 3],
          [6, 4]
        ],
        [
          [13, 7],
          [2, 7],
          [2, 5],
          [6, 5],
          [6, 4]
        ]
      ],
      obstacles: [
        [0, 4], [13, 4], [1, 2], [12, 6], [6, 0], [6, 8]
      ],
      waves: [
        {
          groups: [
            { type: 'basic', count: 8, interval: 0.75, pathIndex: 0 },
            { type: 'fast', count: 6, interval: 0.6, pathIndex: 1, delay: 0.5 }
          ]
        },
        {
          groups: [
            { type: 'fast', count: 10, interval: 0.48, pathIndex: 0 },
            { type: 'armoured', count: 4, interval: 1.2, pathIndex: 1, delay: 0.4 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 5, interval: 1.15, pathIndex: 0 },
            { type: 'heavy', count: 5, interval: 1.15, pathIndex: 1, delay: 0.5 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 6, interval: 1.0, pathIndex: 0 },
            { type: 'fast', count: 12, interval: 0.42, pathIndex: 1, delay: 0.4 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 7, interval: 1.0, pathIndex: 0 },
            { type: 'armoured', count: 7, interval: 1.0, pathIndex: 1, delay: 0.5 }
          ]
        },
        {
          groups: [
            { type: 'fast', count: 14, interval: 0.36, pathIndex: 0 },
            { type: 'fast', count: 14, interval: 0.36, pathIndex: 1, delay: 0.3 },
            { type: 'armoured', count: 6, interval: 0.95, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'armoured', count: 9, interval: 0.85, pathIndex: 0 },
            { type: 'heavy', count: 8, interval: 0.95, pathIndex: 1, delay: 0.5 },
            { type: 'fast', count: 12, interval: 0.38, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          groups: [
            { type: 'heavy', count: 9, interval: 0.85, pathIndex: 0 },
            { type: 'armoured', count: 9, interval: 0.85, pathIndex: 1, delay: 0.4 },
            { type: 'fast', count: 16, interval: 0.34, pathIndex: 1, delay: 1.0 }
          ]
        },

        
        {
          groups: [
            { type: 'armoured', count: 11, interval: 0.8, pathIndex: 0 },
            { type: 'armoured', count: 11, interval: 0.8, pathIndex: 1, delay: 0.4 },
            { type: 'heavy', count: 10, interval: 0.85, pathIndex: 0, delay: 1.0 }
          ]
        },
        {
          isBossWave: true,
          groups: [
            { type: 'armoured', count: 6, interval: 0.9, pathIndex: 0 },
            { type: 'armoured', count: 6, interval: 0.9, pathIndex: 1, delay: 0.3 },
            { type: 'boss', count: 1, interval: 1.0, pathIndex: 0, delay: 2.2 },
            { type: 'fast', count: 12, interval: 0.45, pathIndex: 1, delay: 2.5 }
          ]
        }
      ]
    }
  ];
  global.GameLevels = {
    GRID_COLS,
    GRID_ROWS,
    TILE_SIZE,
    THEMES,
    LEVELS,
    computePathCells,
    toPixelPath
  };
})(window);
