shader_type canvas_item;

uniform bool enable_dither = true;
uniform float color_levels = 32.0; // PS1 5-bit per channel feel

void fragment() {
	vec4 col = texture(TEXTURE, UV);
	if (enable_dither) {
		ivec2 px = ivec2(FRAGCOORD.xy);
		int x = px.x & 3;
		int y = px.y & 3;
		int idx = x + y * 4;
		float bayer = 0.0;
		if (idx == 0) bayer = 0.0;
		else if (idx == 1) bayer = 8.0;
		else if (idx == 2) bayer = 2.0;
		else if (idx == 3) bayer = 10.0;
		else if (idx == 4) bayer = 12.0;
		else if (idx == 5) bayer = 4.0;
		else if (idx == 6) bayer = 14.0;
		else if (idx == 7) bayer = 6.0;
		else if (idx == 8) bayer = 3.0;
		else if (idx == 9) bayer = 11.0;
		else if (idx == 10) bayer = 1.0;
		else if (idx == 11) bayer = 9.0;
		else if (idx == 12) bayer = 15.0;
		else if (idx == 13) bayer = 7.0;
		else if (idx == 14) bayer = 13.0;
		else bayer = 5.0;
		float d = (bayer / 16.0 - 0.5) / color_levels;
		col.rgb = floor(clamp(col.rgb + d, 0.0, 1.0) * color_levels + 0.5) / color_levels;
	}
	COLOR = col;
}
