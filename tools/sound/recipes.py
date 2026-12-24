"""Which recording becomes which game sound. A file is named `<source>/<name or glob>`; sources are listed in sources.py."""
from engines import ENGINES

AMB = 'cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min'
FAN = 'fantozzis-footsteps-grasssand-stone'
TINY = 'different-steps-on-wood-stone-leaves-gravel-and-mud'
S2 = '100-cc0-sfx-2'
S1 = '100-cc0-sfx'
BFH = '75-cc0-breaking-falling-hit-sfx'
MW = '100-cc0-metal-and-wood-sfx'
RPG = '50-rpg-sound-effects'
R80 = '80-cc0-rpg-sfx'
UI = 'interface-sounds'
MISC = 'various-sound-effects-0'
GUNS = 'the-free-firearm-sound-library'
CAR = 'car-sound-effects-pack-low-quality'


def s(cls, *takes, **kw):
    return {'class': cls, 'takes': list(takes), **kw}


def files(prefix, *names):
    return [f'{prefix}/{n}' for n in names]


def cut(f, a, b, **kw):
    return {'f': f, 'cut': (a, b), **kw}


def pull(f, n, longest, **kw):
    return {'f': f, 'hits': n, 'max': longest, **kw}


UISOUNDS = {
    'click': s('ui', *files(UI, 'click_001.ogg', 'click_002.ogg', 'click_003.ogg')),
    'no': s('ui', *files(UI, 'error_004.ogg'), lp=3500),
    'talk': s('ui', *files(UI, 'pluck_001.ogg', 'pluck_002.ogg')),
    'claim': s('ui', *files(UI, 'confirmation_001.ogg', 'confirmation_002.ogg')),
    'takeover': s('ui', '85-short-music-jingles/jingles_STEEL10.ogg'),
    'lost': s('ui', 'ui-sound-effects-button-clicks-user-feedback-notifications/negative_sound.wav'),
    'alarm': s('ui', f'{S1}/bell_01.ogg', max=.9, tail=.25),
    'pickup': s('item', *files(RPG, 'handleSmallLeather.ogg', 'handleSmallLeather2.ogg', 'beltHandle1.ogg', 'bookPlace1.ogg')),
}

STEPS = {
    'step_grass': s('step', pull(f'{AMB}/11_Footsteps_In_Forest.mp3', 7, .42), f'{TINY}/leaves01.ogg', f'{TINY}/leaves02.ogg', hp=70),
    'step_dirt': s('step', pull(f'{AMB}/11_Footsteps_In_Forest.mp3', 5, .38, rate=.86, lp=2600), f'{TINY}/mud02.ogg',
                   cut(f'{TINY}/gravel.ogg', 0, .35), hp=60, lp=5500),
    'step_stone': s('step', *[f'{FAN}/flac/Fantozzi-Stone{n}.flac' for n in ('L1', 'L2', 'L3', 'R1', 'R2', 'R3')], max=.34, hp=70),
    'step_sand': s('step', *[f'{FAN}/flac/Fantozzi-Sand{n}.flac' for n in ('L1', 'L2', 'L3', 'R1', 'R2', 'R3')], max=.36, hp=60),
    'step_wood': s('step', *files(S2, 'sfx100v2_footstep_wood_01.ogg', 'sfx100v2_footstep_wood_02.ogg', 'sfx100v2_footstep_wood_03.ogg',
                                  'sfx100v2_footstep_wood_04.ogg'), *files(TINY, 'wood01.ogg', 'wood02.ogg', 'wood03.ogg'), max=.32),
    'step_water': s('step', *files(S2, 'sfx100v2_footstep_wet_01.ogg', 'sfx100v2_footstep_wet_02.ogg', 'sfx100v2_footstep_wet_03.ogg'),
                    *files('40-cc0-water-splash-slime-sfx', 'splash_09.ogg', 'splash_10.ogg', 'splash_06.ogg'), max=.42, tail=.09),
    'splash': s('work', *files('40-cc0-water-splash-slime-sfx', 'splash_02.ogg', 'splash_03.ogg', 'splash_14.ogg'), max=.8, tail=.2),
    'cloth': s('cloth', *files(RPG, 'cloth1.ogg', 'cloth2.ogg', 'cloth3.ogg', 'cloth4.ogg', 'clothBelt.ogg'), hp=120),
    'thump': s('fight', *[f'12-wet-towel-hittingfallingpunching-floor-sounds/wet_towel_on_floor-{n}.flac' for n in ('01', '03', '05', '09')],
               lp=2200, max=.4, tail=.1),
}

VOICE_F = 'female-rpg-voice-starter-pack'
HURT_F = 'female-hurt-grunts-groans/female_hurt_grunts_groans_1.ogg'
VOICES = {
    'jumpM': s('voice', *[f'15-vocal-male-strainhurtpainjump-sounds/slightscream-{n}.flac' for n in ('02', '11', '12')], max=.34, tail=.09, hp=90),
    'hurtM': s('voice', *[f'15-vocal-male-strainhurtpainjump-sounds/slightscream-{n}.flac' for n in ('01', '03', '08', '09', '13')], max=.55, tail=.1, hp=90, onset=-12),
    'jumpF': s('voice', *files(VOICE_F, 'Type 2/jump1.wav', 'Type 2/jump2.wav', 'Type 2/jump3.wav'), max=.45, tail=.08, hp=120),
    'hurtF': s('voice', *files(VOICE_F, 'Type 2/damaged1.wav', 'Type 2/damaged2.wav', 'Type 2/damaged3.wav'),
               cut(HURT_F, 2.0, 2.75), cut(HURT_F, 3.65, 4.2), max=.7, tail=.12, hp=120),
    'eat': s('item', f'{MISC}/nom.wav', {'f': f'{MISC}/nom.wav', 'rate': .88}, {'f': f'{MISC}/nom.wav', 'rate': 1.14}),
    'drink': s('item', f'{MISC}/glug.wav'),
}

HITS = '37-hitspunches'
SW = 'swishes-sound-pack'
FIGHT = {
    'swish': s('cloth', *files(SW, 'swish-1.wav', 'swish-3.wav', 'swish-5.wav', 'swish-7.wav', 'swish-9.wav'), max=.34, tail=.08, hp=200),
    'punchHit': s('fight', *files(HITS, 'hit20.mp3.flac', 'hit22.mp3.flac', 'hit25.mp3.flac', 'hit32.mp3.flac', 'hit36.mp3.flac'), max=.3, tail=.09),
    'batHit': s('fight', *files(S2, 'sfx100v2_hit_01.ogg', 'sfx100v2_hit_02.ogg', 'sfx100v2_wood_hit_01.ogg', 'sfx100v2_wood_hit_02.ogg'), max=.35, tail=.1),
    'bowDraw': s('item', f'{RPG}/creak3.ogg', {'f': f'{RPG}/creak1.ogg', 'rate': 1.25}, max=.6),
    'bowShoot': s('fight', {'f': f'{SW}/swish-2.wav', 'rate': 1.35}, {'f': f'{SW}/swish-4.wav', 'rate': 1.3}, max=.25, tail=.08, hp=250),
    'arrowHit': s('fight', *files(BFH, 'bfh1_wood_hit_01.ogg', 'bfh1_wood_hit_02.ogg', 'bfh1_wood_hit_03.ogg'), max=.22, tail=.08, hp=150),
}

LIB = 'Prepared SFX Library'
GUN = {
    'pistol': s('gun', pull(f'{GUNS}/{LIB}/1911/A_42P.wav', 2, .75, gap=1.0), pull(f'{GUNS}/{LIB}/Bersa/F_47P.wav', 2, .75, gap=1.0),
                tail=.25, hp=45, drive=5),
    'pistolFar': s('gun', pull(f'{GUNS}/{LIB}/1911/A_34P.wav', 2, 1.3, gap=1.0), pull(f'{GUNS}/{LIB}/Bersa/F_41P.wav', 1, 1.3, gap=1.0),
                   tail=.5, hp=60, lp=2400),
    'rifle': s('gun', pull(f'{GUNS}/{LIB}/AR-15/D_32P.wav', 2, .9, gap=1.0), pull(f'{GUNS}/{LIB}/Mosin Nagant/M_26P.wav', 2, .9, gap=1.0),
               tail=.3, hp=40, drive=5),
    'rifleFar': s('gun', pull(f'{GUNS}/{LIB}/AK-47/C_34P.wav', 3, 1.5, gap=1.5), tail=.6, hp=55, lp=2000),
    'reload': s('item', 'gun-reload-sounds/gunreload1.wav', 'gun-reload-sounds/assaultriflereload1_0.wav', hp=150),
    'empty': s('item', pull('equipment-clicks-iii/equipment_clicks3.wav', 3, .16, gap=.3), hp=250),
    'hitDirt': s('work', f'{MISC}/small_rock_impact.wav', *files(S2, 'sfx100v2_footstep_01.ogg', 'sfx100v2_footstep_02.ogg'), max=.22, tail=.08, lp=4500),
    'hitWood': s('work', *files(MW, 'wood_hit_01.ogg', 'wood_hit_05.ogg', 'wood_hit_09.ogg'), max=.22, tail=.08),
    'hitStone': s('work', f'{BFH}/bfh1_rock_hit_01.ogg', f'{MISC}/snd_bullethit.wav', f'{MISC}/tap_stone.wav', max=.22, tail=.08),
    'hitMetal': s('work', *files(BFH, 'bfh1_metal_hit_02.ogg', 'bfh1_metal_hit_03.ogg', 'bfh1_metal_hit_04.ogg'), max=.35, tail=.15, hp=300),
}

WORK = {
    'chop': s('work', f'{RPG}/chop.ogg', *files(MW, 'wood_hit_02.ogg', 'wood_hit_04.ogg', 'wood_hit_07.ogg', 'wood_hit_08.ogg'), max=.4, tail=.1),
    'pick': s('work', *files(S2, 'sfx100v2_stones_01.ogg', 'sfx100v2_stones_02.ogg', 'sfx100v2_stones_03.ogg'), f'{R80}/item_stone_03.ogg',
              max=.34, tail=.1, shelf=(2000, 3)),
    'shovel': s('work', 'shovel-sound/shovel_0.ogg', {'f': 'shovel-sound/shovel_0.ogg', 'rate': .87}, cut(f'{TINY}/gravel.ogg', 0, .6), max=.55, tail=.12),
    'hammer': s('work', *files(MW, 'wood_hammer_01.ogg', 'wood_hammer_02.ogg', 'hammer_02.ogg', 'hammer_04.ogg'), max=.3, tail=.08),
    'crack': s('work', *files(MW, 'wood_cracking_01.ogg', 'wood_cracking_02.ogg', 'wood_cracking_03.ogg'), f'{BFH}/bfh1_wood_breaking_03.ogg'),
    'treeFall': s('gun', cut('tree-chop-fall-thud/chop-tree-fall.ogg', .6, 2.67), tail=.3),
    'breakWood': s('work', *files(BFH, 'bfh1_wood_breaking_01.ogg', 'bfh1_wood_breaking_04.ogg', 'bfh1_wood_falling_02.ogg'), max=.7),
    'breakStone': s('work', *files(BFH, 'bfh1_rock_breaking_01.ogg', 'bfh1_rock_breaking_02.ogg', 'bfh1_rock_breaking_03.ogg'), max=.8, tail=.15),
    'breakEarth': s('work', f'{BFH}/bfh1_rock_falling_02.ogg', f'{BFH}/bfh1_rock_falling_05.ogg', f'{TINY}/gravel.ogg', max=.6, tail=.15, lp=2500),
    'breakGlass': s('work', *files(BFH, 'bfh1_glass_breaking_01.ogg', 'bfh1_glass_breaking_03.ogg', 'bfh1_glass_breaking_05.ogg'), max=.8, tail=.15),
    'breakSand': s('work', *[{'f': f'{FAN}/flac/Fantozzi-Sand{n}.flac', 'rate': .72} for n in ('L1', 'R2')], max=.5, tail=.15),
    'breakMetal': s('work', *files(BFH, 'bfh1_metal_falling_02.ogg', 'bfh1_metal_falling_04.ogg'), max=.8, tail=.15),
    'placeWood': s('work', *files(R80, 'wood_01.ogg', 'wood_02.ogg', 'wood_03.ogg'), max=.28),
    'placeStone': s('work', *files(R80, 'item_stone_02.ogg', 'item_stone_04.ogg'), f'{BFH}/bfh1_rock_falling_04.ogg', max=.3, tail=.08),
    'placeEarth': s('work', *[f'{FAN}/flac/Fantozzi-Sand{n}.flac' for n in ('L3', 'R1')], max=.25, tail=.1, lp=1400),
    'placeGlass': s('work', *files(BFH, 'bfh1_glass_hit_01.ogg', 'bfh1_glass_hit_02.ogg'), max=.3, tail=.1),
    'placeSand': s('work', *[f'{FAN}/flac/Fantozzi-Sand{n}.flac' for n in ('L2', 'R3')], max=.3, tail=.1, hp=300),
    'placeMetal': s('work', f'{BFH}/bfh1_metal_hit_01.ogg', f'{BFH}/bfh1_metal_hit_05.ogg', max=.3, tail=.12),
    'door': s('work', *files('door-open-door-close-set', 'qubodup-DoorOpen02.flac', 'qubodup-DoorClose03.flac', 'qubodup-DoorClose07.flac'), max=.9, tail=.15),
    'chest': s('work', 'open-chest-sfx/open chest_0.wav', max=1.3, tail=.35),
    'craft': s('work', *files(MW, 'tools_01.ogg', 'tools_07.ogg'), max=.5),
}

ANIMALS = {
    'cow': s('animal', *files('freesound', '546481', '546479'), cut('freesound/401636', .25, 3.7), 'freesound/700380', hp=60, tail=.15),
    'horse': s('animal', 'freesound/269571', 'freesound/521246', cut('freesound/59569', 0, 1.95), cut('freesound/475483', 0, .5),
               cut('freesound/397236', .4, 2.35), hp=90, tail=.12),
    'deer': s('animal', cut('freesound/696777', 0, 1.3), tail=.15, hp=90),
    'hoof': s('step', pull('horse-trotting/Trot.ogg', 6, .22, gap=.12), hp=80),
}

VEHICLE = {
    'horn': s('car', f'{CAR}/Car_Horn.ogg', hp=150),
    'carDoor': s('car', 'cardoorsfx/door_closing.wav', f'{CAR}/Car_Door_Close.ogg'),
    # crashes by strength: a dent, a hard hit, a wreck; `parts` is what falls off afterwards
    'crashSoft': s('car', f'{MW}/metal_slam_01.ogg', cut('freesound/592388', 0, .5), max=.5, tail=.2, hp=70),
    'crash': s('gun', 'crash-collision/qubodup-crash.ogg', cut('freesound/592388', 0, 1.3), max=1.1, tail=.3),
    'crashHard': s('gun', cut('freesound/237375', .25, 2.0), max=1.6, tail=.5),
    'window': s('work', 'freesound/587928', max=1.2, tail=.3),
    'parts': s('work', cut('freesound/592388', 1.35, 2.2), cut('freesound/73199', 2.2, 4.4), max=1.6, tail=.4, hp=200),
    'closedStart': s('car', cut('freesound/779214', 1.0, 3.3), shelf=(200, 4), tail=.5),
    'closedStop': s('engine', cut('freesound/779214', 10.3, 12.0), shelf=(200, 4), floor=-50),
    'dhoolStart': s('car', cut('freesound/448217', 15.0, 17.0), shelf=(200, 3), tail=.5),
    'dhoolStop': s('engine', cut('freesound/448217', 99.4, 100.9), shelf=(200, 3), floor=-50),
    # the pops of an exhaust when the foot comes off
    'pop': s('work', pull('freesound/797835', 5, .22, gap=.09), hp=90, lp=4500, tail=.08),
    'tyreGravel': s('tyre', cut('freesound/784177', 24, 56), loop=3.4, cross=.6, hp=110),
    'tyreDirt': s('tyre', cut('freesound/637192', 22, 42), loop=3.2, cross=.6, hp=120, shelf=(700, 8)),
    'tyreGrass': {'class': 'tyre', 'grains': [f'{AMB}/11_Footsteps_In_Forest.mp3'], 'seconds': 2.6, 'rate': 24, 'hp': 120},
    'tyreWood': s('tyre', cut('freesound/437077', 5, 47), loop=2.8, cross=.5, hp=90, lp=4000),
    'tyreWet': s('tyre', cut('freesound/381698', 4.8, 8.4), loop=2.4, cross=.5, hp=250),
    'skid': s('tyre', cut('freesound/883056', .7, 3.6), loop=2.1, cross=.5, hp=150),
    'stone': s('work', pull('freesound/637192', 8, .16, gap=.15), hp=1100, tail=.05),
    'creak': s('item', pull('freesound/86234', 6, .5, gap=.35), hp=160, tail=.12),
    'bump': s('car', cut('freesound/86234', .7, 1.25), cut('freesound/86234', 20.1, 20.75), max=.45, hp=45, tail=.15, shelf=(150, 5)),
}

# every engine loop is described in engines.py; all are played by src/audio/engine.js
ENGINE = {f'{car}_{name}': {'class': 'engine', 'engine': spec} for car, loops in ENGINES.items() for name, spec in loops.items()}

NATURE = {
    'wind': s('bed', 'wind/Wind2.ogg', loop=4.6, cross=1.2, hp=60),
    'leaves': s('bed', f'{AMB}/08_Autumn_Forest_Morasko.mp3', loop=14, cross=2, hp=250),
    'birds': s('bed', 'ambient-bird-sounds/birds-isaiah658_0.ogg', loop=18, cross=2, hp=900),
    'crickets': s('bed', f'{AMB}/09_Night_River_Crickets_Frogs.mp3', loop=12, cross=2, hp=300),
    'river': s('bed', f'{AMB}/02_River_High_Flow.mp3', loop=10, cross=1.5, hp=120, lp=5500),
    'falls': s('bed', {'f': f'{AMB}/02_River_High_Flow.mp3', 'at': 200, 'rate': .82}, loop=8, cross=1.5, hp=50, shelf=(2500, 4)),
    'rain': s('bed', f'{AMB}/01_Rainy_Morning_Wyoming.mp3', loop=10, cross=1.5, hp=200),
    'campfire': s('bed', f'{AMB}/07_Fire_After_Rain_Forest.mp3', loop=9, cross=1.2, hp=80),
}

# sprite name -> (kbit/s, sounds), in the order they are fetched
SPRITES = {
    'ui': (112, UISOUNDS),
    'steps': (112, STEPS),
    'nature': (96, NATURE),
    'work': (112, WORK),
    'voice': (112, VOICES),
    'fight': (112, {**FIGHT, **GUN}),
    'animals': (96, ANIMALS),
    'vehicle': (96, VEHICLE),
    'engine': (96, ENGINE),
}
