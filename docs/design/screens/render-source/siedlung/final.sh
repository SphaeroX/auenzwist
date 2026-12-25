# Endfassungen (Kameras). Aufruf: bash final.sh
cd "$(dirname "$0")"; mkdir -p tmp; N=${N:-48}
bash r.sh calm tmp/f_calm.jpg $N 1.5 1600 720 44.963_37.951_66.900_24.655_1.350_23.746_26.048
bash r.sh build tmp/f_build.jpg $N 1.5 1600 720 47.988_34.974_66.958_29.740_1.350_29.521_33.428
bash r.sh selected tmp/f_selected.jpg $N 1.5 1600 720 48.495_35.000_66.483_30.300_1.350_28.835_31.009
export KB=745
bash r.sh calm tmp/f_desk-calm.jpg $N 1.5 2160 1350 "60_67_107_8_11_2_39&d=1"
bash r.sh build tmp/f_desk-build.jpg $N 1.5 2160 1350 "58_52_92_25_2.2_14_30.5"
bash r.sh selected tmp/f_desk-selected.jpg $N 1.5 2160 1350 "58_52_92_25_2.2_14_30.5"
bash r.sh calm tmp/f_start.jpg $N 1.5 2160 1350 "88_30_66_-24_9_6_36&dawn=1&sun=-.86_.22_.34"
bash r.sh build tmp/m1.jpg $N 1.5 600 800 "50_37_70_32.3_4.6_26_31"
bash r.sh build tmp/m2.jpg $N 1.5 600 800 "40.5_37_57.6_22.8_4.6_13.6_31&bad=1"
KB=390 bash r.sh selected tmp/scr.jpg $N 1.5 1600 720 "39.0_35_54_21.0_1.35_15.5_31&scr=1"
python -c "
from PIL import Image
W=Image.new('RGB',(1200,800),(241,230,205));W.paste(Image.open('tmp/m1.jpg').crop((3,0,597,800)),(0,0));W.paste(Image.open('tmp/m2.jpg').crop((3,0,597,800)),(606,0));W.save('tmp/f_mark-build.jpg',quality=92)"
