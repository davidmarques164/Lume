set -e
for i in 1 2 3 4; do
case $i in
1) filter="gradients=s=960x540:r=24:c0=0x0a1028:c1=0xc34c24:c2=0xffcd72:c3=0x370e22:n=4:type=spiral:speed=0.05";;
2) filter="mandelbrot=size=960x540:rate=24:outer=normalized_iteration_count:start_scale=2:end_scale=0.05:end_pts=280";;
3) filter="gradients=s=960x540:r=24:c0=0x01202f:c1=0x00b59d:c2=0x061d28:c3=0x1588cf:n=4:type=circular:speed=0.09";;
4) filter="gradients=s=960x540:r=24:c0=0x221332:c1=0x925ec5:c2=0xe66579:c3=0x34183a:n=4:type=spiral:speed=0.08";;
esac
ffmpeg -v error -y -f lavfi -i "$filter" -t 12 -vf format=yuv420p -c:v libx264 -threads 3 -preset veryfast -crf 24 -movflags +faststart Lume/media/$i.mp4
ffmpeg -v error -y -ss 3 -i Lume/media/$i.mp4 -frames:v 1 Lume/media/$i.jpg
done
