# Vẽ lại bộ icon app: pip install cairocffi && python3 scripts/make-icons.py
import cairocffi as cairo, math
GREEN=(0x16/255,0xA3/255,0x4A/255); DARK=(0x0F/255,0x7A/255,0x37/255); WHITE=(1,1,1)

def court(ctx, cx, cy, w, color, stroke=None):
    """Sân nhìn từ trên: khung bo góc, vạch giữa, vòng tròn giữa, hai khu cầu môn."""
    h = w*0.64; s = stroke or w*0.06
    ctx.set_source_rgb(*color); ctx.set_line_width(s); ctx.set_line_join(cairo.LINE_JOIN_ROUND); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    x0,y0=cx-w/2,cy-h/2; r=w*0.07
    ctx.new_path()
    ctx.arc(x0+w-r,y0+r,r,-math.pi/2,0); ctx.arc(x0+w-r,y0+h-r,r,0,math.pi/2)
    ctx.arc(x0+r,y0+h-r,r,math.pi/2,math.pi); ctx.arc(x0+r,y0+r,r,math.pi,1.5*math.pi); ctx.close_path(); ctx.stroke()
    ctx.move_to(cx,y0); ctx.line_to(cx,y0+h); ctx.stroke()
    ctx.new_path(); ctx.arc(cx,cy,h*0.2,0,2*math.pi); ctx.stroke()
    bw,bh=w*0.13,h*0.42
    for side in (0,1):
        bx = x0 if side==0 else x0+w-bw
        ctx.rectangle(bx,cy-bh/2,bw,bh); ctx.stroke()
    ctx.new_path()

def surface(size):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,size,size); return s, cairo.Context(s)

def bg(ctx,size,rounded=0):
    g=cairo.LinearGradient(0,0,0,size); g.add_color_stop_rgb(0,*GREEN); g.add_color_stop_rgb(1,*DARK)
    ctx.set_source(g)
    if rounded:
        r=size*rounded; ctx.new_path()
        ctx.arc(size-r,r,r,-math.pi/2,0); ctx.arc(size-r,size-r,r,0,math.pi/2); ctx.arc(r,size-r,r,math.pi/2,math.pi); ctx.arc(r,r,r,math.pi,1.5*math.pi); ctx.close_path(); ctx.fill()
    else: ctx.paint()

import os
out=os.path.join(os.path.dirname(__file__), '..', 'assets', 'images') + '/'
s,c=surface(1024); bg(c,1024); court(c,512,512,640,WHITE); s.write_to_png(out+'icon.png')
s,c=surface(512); bg(c,512); s.write_to_png(out+'android-icon-background.png')
s,c=surface(512); court(c,256,256,250,WHITE); s.write_to_png(out+'android-icon-foreground.png')
s,c=surface(432); court(c,216,216,210,WHITE); s.write_to_png(out+'android-icon-monochrome.png')
s,c=surface(48); bg(c,48,0.22); court(c,24,24,34,WHITE,stroke=3); s.write_to_png(out+'favicon.png')
s,c=surface(512); court(c,256,256,440,WHITE); s.write_to_png(out+'splash-icon.png')
s,c=surface(512); bg(c,512,0.22); court(c,256,256,320,WHITE); pass
