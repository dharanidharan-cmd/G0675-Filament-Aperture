/**
 * Level definitions for FILAMENT APERTURE (Logical Playfield: 1200 x 720)
 */
window.FILAMENT_LEVELS = [
  {
    id: 1,
    code: 'LEVEL 1',
    name: 'FIRST IGNITION',
    difficulty: 'Easy',
    timeLimit: 75,
    fadeFloor: 0.38,
    hasTutorial: true,
    aperture: {
      x: 205,
      y: 520,
      initialAngle: -0.58,
      initialOpening: 0.82
    },
    bumpers: [
      {
        id: 'B1',
        x1: 435,
        y1: 183,
        x2: 685,
        y2: 177,
        label: 'REFLECTOR A'
      }
    ],
    baffles: [],
    anodes: [
      {
        id: 'A1',
        x: 550,
        y: 505,
        radius: 28,
        heatRate: 0.22,
        coolRate: 0.28,
        label: 'ANODE α'
      }
    ],
    targets: [
      {
        id: 'T1',
        x: 900,
        y: 480,
        radius: 42,
        shape: 'triode',
        label: 'TRIODE SPECIMEN'
      }
    ],
    decorTubes: [
      { x: 110, y: 120, h: 90 },
      { x: 1090, y: 130, h: 100 },
      { x: 1095, y: 585, h: 85 }
    ],
    laneLabels: []
  },
  {
    id: 2,
    code: 'LEVEL 2',
    name: 'SPLIT REFLECTION',
    difficulty: 'Medium',
    timeLimit: 60,
    fadeFloor: 0.34,
    hasTutorial: false,
    aperture: {
      x: 170,
      y: 360,
      initialAngle: 0.0,
      initialOpening: 0.78
    },
    bumpers: [
      // Upper Lane Reflectors
      {
        id: 'U1',
        x1: 355,
        y1: 125,
        x2: 545,
        y2: 125,
        label: 'UPPER REFLECTOR 1'
      },
      {
        id: 'U2',
        x1: 591,
        y1: 305,
        x2: 769,
        y2: 331,
        label: 'UPPER REFLECTOR 2'
      },
      // Lower Lane Reflectors
      {
        id: 'L1',
        x1: 370,
        y1: 575,
        x2: 570,
        y2: 595,
        label: 'LOWER REFLECTOR 1'
      },
      {
        id: 'L2',
        x1: 670,
        y1: 447,
        x2: 850,
        y2: 447,
        label: 'LOWER REFLECTOR 2'
      }
    ],
    baffles: [
      {
        id: 'DIV1',
        x1: 340,
        y1: 368,
        x2: 820,
        y2: 368,
        label: 'OPTICAL BULKHEAD'
      }
    ],
    anodes: [
      {
        id: 'A1',
        x: 485,
        y: 282,
        radius: 27,
        heatRate: 0.36,
        coolRate: 0.22,
        label: 'ANODE α'
      },
      {
        id: 'A2',
        x: 585,
        y: 465,
        radius: 27,
        heatRate: 0.36,
        coolRate: 0.22,
        label: 'ANODE β'
      }
    ],
    targets: [
      {
        id: 'T1',
        x: 1000,
        y: 178,
        radius: 40,
        shape: 'coil',
        label: 'TESLA COIL'
      },
      {
        id: 'T2',
        x: 1000,
        y: 560,
        radius: 40,
        shape: 'orrery',
        label: 'ORRERY GEAR'
      }
    ],
    decorTubes: [
      { x: 95, y: 110, h: 85 },
      { x: 95, y: 605, h: 85 },
      { x: 1110, y: 360, h: 110 }
    ],
    laneLabels: [
      { x: 295, y: 215, text: 'LANE 01 // UPPER' },
      { x: 295, y: 505, text: 'LANE 02 // LOWER' }
    ]
  }
];
