"""What the engine loops are made of (see engine.py). Every source is a CC0 recording from freesound.org.

`closed`: petrol four-cylinder. Under load a 1985 hatchback at full throttle through its gears and a saloon with a hole in the
exhaust; off load and idling a pickup's engine at steady and falling revs.
`dhool`: diesel four-cylinder with an open exhaust. A small diesel gives idle, clatter and low revs; the pipe is a microphone
tied to the muffler of a driven car, under load when it pulls and off load when it rolls out.
"""
HATCH, HOLE, PICKUP = 'freesound/141459', 'freesound/390744', 'freesound/779214'
DIESEL, TDI, MUFFLER = 'freesound/865222', 'freesound/448217', 'freesound/402825'

# the average spectrum aimed at, dB by Hz: strong between 100 and 1500 Hz, where a phone still plays
PULL = {30: -16, 60: -7, 110: 0, 250: 0, 500: -2, 1000: -6, 2000: -13, 4000: -22, 8000: -33, 15000: -48}
ROLL = {30: -13, 60: -4, 110: 0, 250: -1, 500: -5, 1000: -11, 2000: -20, 4000: -30, 8000: -42, 15000: -56}
DEEP = {30: -9, 60: -2, 110: 1, 250: 0, 500: -3, 1000: -8, 2000: -13, 4000: -21, 8000: -31, 15000: -46}
DEEPROLL = {30: -8, 60: -1, 110: 1, 250: -2, 500: -7, 1000: -13, 2000: -20, 4000: -28, 8000: -39, 15000: -54}


def one(hz, seconds, curve, *parts, most=10):
    return {'hz': hz, 'seconds': seconds, 'curve': curve, 'parts': parts, 'most': most}


ENGINES = {
    'closed': {
        'idle': one(28, 3.0, ROLL, (1, [(PICKUP, 36, 46, 25, 33)]), most=14),
        'on1': one(42, 2.4, PULL, (1, [(HOLE, 10.6, 12.7, 28, 48), (HOLE, 21.8, 23.3, 40, 60), (HOLE, 34.6, 36.2, 44, 56)])),
        'off1': one(42, 2.0, ROLL, (1, [(PICKUP, 197.6, 199.2, 28, 58), (PICKUP, 202, 203.2, 30, 58), (PICKUP, 213.4, 215, 29, 58), (PICKUP, 236.6, 239, 30, 56)])),
        'on2': one(64, 2.4, PULL, (1, [(HOLE, 25.6, 29.4, 48, 72), (HOLE, 19.9, 21.6, 50, 76), (HOLE, 37, 39.6, 56, 72)])),
        'off2': one(64, 2.2, ROLL, (1, [(PICKUP, 113, 119, 60, 73)]), most=14),
        'on3': one(95, 2.4, PULL, (1, [(HATCH, 13.3, 14.6, 90, 112), (HATCH, 14.4, 15.8, 95, 135), (HATCH, 48.8, 51.5, 105, 125)]), most=14),
        'off3': one(95, 2.2, ROLL, (1, [(PICKUP, 160, 166, 90, 105)]), most=14),
        'on4': one(140, 2.6, PULL, (1, [(HATCH, 41, 47.8, 132, 150)]), most=14),
        'off4': one(140, 2.0, ROLL, (1, [(PICKUP, 168, 175, 90, 105)]), most=14),
        'on5': one(195, 2.2, PULL, (1, [(HATCH, 22.2, 25.1, 170, 212), (HATCH, 17.6, 19.2, 165, 215)])),
        'off5': one(195, 1.8, ROLL, (1, [(HATCH, 28.5, 33.8, 135, 185)]), most=14),
    },
    'dhool': {
        'idle': one(29, 3.0, DEEPROLL, (1, [(DIESEL, .2, 4, 25, 30), (DIESEL, 58, 62.6, 25, 30)]), (.8, [(MUFFLER, 611, 619, 35, 41, 8)]), most=14),
        'on1': one(44, 2.4, DEEP, (.8, [(DIESEL, 9.6, 12.4, 33, 58), (DIESEL, 39.4, 42.4, 38, 60)]), (1, [(MUFFLER, 690.2, 695, 76, 120, 8)]), most=12),
        'off1': one(44, 2.0, DEEPROLL, (.7, [(TDI, 20.3, 23.2, 55, 64)]), (1, [(MUFFLER, 293, 297.4, 74, 96, 8)]), most=12),
        'on2': one(66, 2.4, DEEP, (.7, [(DIESEL, 12.2, 15.2, 50, 82), (DIESEL, 41.5, 44, 50, 84)]), (1, [(MUFFLER, 239.5, 243.5, 100, 118, 8)]), most=12),
        'off2': one(66, 2.2, DEEPROLL, (.6, [(TDI, 78.5, 84, 68, 80)]), (1, [(MUFFLER, 289, 295, 78, 110, 8)]), most=12),
        'on3': one(97, 2.4, DEEP, (.6, [(DIESEL, 15, 16.8, 70, 118), (DIESEL, 52.5, 53.6, 74, 126)]), (1, [(MUFFLER, 242, 247.5, 108, 142, 8)]), most=12),
        'off3': one(97, 2.2, DEEPROLL, (.6, [(TDI, 51, 53.2, 90, 130), (TDI, 54.5, 56.5, 80, 135)]), (1, [(MUFFLER, 286, 291.4, 90, 125, 8)]), most=12),
        'on4': one(138, 2.4, DEEP, (1, [(MUFFLER, 305, 313.6, 124, 164, 8)]), most=12),
        'off4': one(138, 2.0, DEEPROLL, (1, [(MUFFLER, 319.5, 328, 112, 145, 8)]), most=12),
    },
}
