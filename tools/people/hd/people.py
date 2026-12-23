"""Shape recipes for the two heroes."""
from mh import macro
F=lambda **k:[(n.replace('__','/').replace('_','-'),v) for n,v in k.items()]
X='expression/units/caucasian/'
MALE=macro('male',{'max':.48,'avg':.52},height=.12,prop=.85)+[
 ('head/head-oval',.30),('head/head-square',.18),('head/head-scale-horiz-decr',.12),('head/head-scale-vert-decr',.18),('head/head-fat-decr',.10),('forehead/forehead-scale-vert-decr',.15),('forehead/forehead-temple-incr',.15),('chin/chin-prominent-incr',.30),('chin/chin-bones-incr',.55),('chin/chin-width-incr',.08),('chin/chin-cleft-incr',.10),('chin/chin-height-decr',.10),
 ('cheek/{s}-cheek-bones-incr',.60),('cheek/{s}-cheek-volume-decr',.10),('cheek/{s}-cheek-inner-decr',.12),('nose/nose-scale-vert-decr',.18),('nose/nose-scale-horiz-decr',.15),('nose/nose-width1-decr',.30),('nose/nose-width3-decr',.40),('nose/nose-point-width-decr',.35),('nose/nose-flaring-decr',.25),('nose/nose-scale-depth-decr',.12),('nose/nose-point-up',.12),
 ('eyebrows/eyebrows-trans-forward',.20),('eyebrows/eyebrows-angle-up',.10),('eyes/{s}-eye-scale-incr',.05),('eyes/{s}-eye-height2-incr',.55),('eyes/{s}-eye-height1-incr',.3),('eyes/{s}-eye-height3-incr',.35),('eyes/{s}-eye-corner2-up',.30),('eyes/{s}-eye-bag-decr',.5),
 ('mouth/mouth-scale-horiz-incr',.06),('mouth/mouth-lowerlip-volume-incr',.45),('mouth/mouth-lowerlip-height-incr',.25),('mouth/mouth-upperlip-volume-incr',.35),('mouth/mouth-upperlip-height-incr',.25),('mouth/mouth-cupidsbow-incr',.25),('mouth/mouth-philtrum-volume-incr',.2),(X+'mouth-corner-puller',.12),
 ('neck/neck-scale-horiz-incr',.35),('neck/neck-scale-depth-incr',.15),('ears/{s}-ear-wing-decr',.45),('ears/{s}-ear-scale-decr',.25),('torso/torso-vshape-incr',.20),('torso/torso-muscle-dorsi-incr',.2),('torso/torso-muscle-pectoral-incr',.2),('armslegs/{s}-upperarm-shoulder-muscle-decr',.25),('head/head-age-decr',.10)]
FEMALE=macro('female',{'avg':.72,'max':.28},height=.2,prop=1.)+[
 ('head/head-oval',.55),('head/head-scale-horiz-decr',.15),('forehead/forehead-scale-vert-decr',.12),('chin/chin-width-decr',.30),('chin/chin-triangle',.15),('chin/chin-prominent-incr',.15),('chin/chin-bones-incr',.15),('cheek/{s}-cheek-bones-incr',.60),('cheek/{s}-cheek-volume-incr',.05),('nose/nose-scale-horiz-decr',.3),('nose/nose-width1-decr',.3),('nose/nose-width3-decr',.45),('nose/nose-point-width-decr',.40),('nose/nose-point-up',.18),('nose/nose-scale-vert-decr',.14),('nose/nose-scale-depth-decr',.12),
 ('eyes/{s}-eye-scale-incr',.12),('eyes/{s}-eye-height2-incr',.45),('eyes/{s}-eye-height1-incr',.2),('eyes/{s}-eye-height3-incr',.25),('eyes/{s}-eye-corner2-up',.30),('eyes/{s}-eye-bag-decr',.5),('eyebrows/eyebrows-trans-up',.05),('mouth/mouth-lowerlip-volume-incr',.6),('mouth/mouth-upperlip-volume-incr',.5),('mouth/mouth-lowerlip-height-incr',.3),('mouth/mouth-upperlip-height-incr',.35),('mouth/mouth-cupidsbow-incr',.35),(X+'mouth-corner-puller',.12),('neck/neck-scale-horiz-decr',.10),('ears/{s}-ear-wing-decr',.45),('ears/{s}-ear-scale-decr',.15),('armslegs/{s}-upperarm-shoulder-muscle-decr',.40),('buttocks/buttocks-volume-decr',.1)]
# lids: where the edges of the open lids stand, in degrees seen from the middle of the eyeball (the iris reaches from -27 to 27)
SPEC=dict(ranger=dict(sex='male',t=MALE,h=1.83,skin='young_lightskinned_male_diffuse3',lids=(18,-27)),trailblazer=dict(sex='female',t=FEMALE,h=1.72,skin='young_lightskinned_female_diffuse3',lids=(21,-28)))
def body(n):
    from mh import Human
    s=SPEC[n];return Human(s['t'],s['h'],s['lids'])
