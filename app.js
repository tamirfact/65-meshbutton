// Color constants
const BUTTON_COLORS = {
    tl: '#EC4B23',
    tr: '#5A42FC',
    bl: '#F4EEE9',
    br: '#FAFAFA'
};

// Shader code - extracted from shaders.js
const VERTEX_SHADER = `
    attribute vec2 a_Position;
    attribute vec2 a_TexCoord;
    varying vec2 v_TexCoord;
    
    void main() {
        gl_Position = vec4(a_Position, 0.0, 1.0);
        v_TexCoord = a_TexCoord;
    }
`;

const FRAGMENT_SHADER = `
    precision mediump float;
    varying vec2 v_TexCoord;
    uniform int warp;
    uniform int npoints;
    uniform vec2 points[32];
    uniform float s2[32];
    uniform vec2 w[32];
    uniform vec4 u_color1;
    uniform vec4 u_color2;
    uniform vec4 u_color3;
    uniform vec4 u_color4;
    uniform vec2 colorPos1;
    uniform vec2 colorPos2;
    uniform vec2 colorPos3;
    uniform vec2 colorPos4;
    uniform float aspectRatio;
    uniform int colorSpace;
    uniform float u_RainbowIntensity;
    uniform bool u_NoiseEnabled;
    uniform int u_NoiseType;
    uniform int u_NoiseBlendMode;
    uniform int u_NoiseAlgorithm;
    uniform float u_NoiseSize;
    uniform float u_NoiseOpacity;
    uniform float u_NoiseWrap;
    uniform vec2 u_Resolution;

    float rbf(vec2 x, vec2 y, float s2) {
        vec2 d = vec2(
            (x.x - y.x) * max(1.0, aspectRatio),
            (x.y - y.y) * max(1.0, 1.0/aspectRatio)
        );
        return sqrt(dot(d, d) + s2);
    }

    vec2 warpPoint(vec2 p) {
        vec2 q = p;
        if (npoints >= 4) {
            for (int i = 0; i < 32; i++) {
                if (i >= npoints) break;
                float r = rbf(p, points[i], s2[i]);
                q += w[i] * r;
            }
        }
        return q;
    }

    vec3 rgb2oklab(vec3 c) {
        float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
        float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
        float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;

        float l_ = pow(l, 1.0/3.0);
        float m_ = pow(m, 1.0/3.0);
        float s_ = pow(s, 1.0/3.0);

        return vec3(
            0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
            1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
            0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
        );
    }

    vec3 oklab2rgb(vec3 c) {
        float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
        float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
        float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;

        float l = l_ * l_ * l_;
        float m = m_ * m_ * m_;
        float s = s_ * s_ * s_;

        return vec3(
            +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
        );
    }

    vec3 rgb2hsl(vec3 color) {
        float maxColor = max(max(color.r, color.g), color.b);
        float minColor = min(min(color.r, color.g), color.b);
        float delta = maxColor - minColor;
        
        vec3 hsl = vec3(0.0, 0.0, (maxColor + minColor) / 2.0);
        
        if (delta > 0.0) {
            hsl.y = hsl.z < 0.5 ? delta / (maxColor + minColor) : delta / (2.0 - maxColor - minColor);
            
            float deltaR = (((maxColor - color.r) / 6.0) + (delta / 2.0)) / delta;
            float deltaG = (((maxColor - color.g) / 6.0) + (delta / 2.0)) / delta;
            float deltaB = (((maxColor - color.b) / 6.0) + (delta / 2.0)) / delta;
            
            if (color.r == maxColor) {
                hsl.x = deltaB - deltaG;
            } else if (color.g == maxColor) {
                hsl.x = (1.0 / 3.0) + deltaR - deltaB;
            } else {
                hsl.x = (2.0 / 3.0) + deltaG - deltaR;
            }
            
            if (hsl.x < 0.0) hsl.x += 1.0;
            if (hsl.x > 1.0) hsl.x -= 1.0;
        }
        
        return hsl;
    }

    float hue2rgb(float p, float q, float t) {
        if (t < 0.0) t += 1.0;
        if (t > 1.0) t -= 1.0;
        if (t < 1.0/6.0) return p + (q - p) * 6.0 * t;
        if (t < 1.0/2.0) return q;
        if (t < 2.0/3.0) return p + (q - p) * (2.0/3.0 - t) * 6.0;
        return p;
    }

    vec3 hsl2rgb(vec3 hsl) {
        vec3 rgb = vec3(0.0);
        
        if (hsl.y == 0.0) {
            rgb = vec3(hsl.z);
        } else {
            float q = hsl.z < 0.5 ? hsl.z * (1.0 + hsl.y) : hsl.z + hsl.y - hsl.z * hsl.y;
            float p = 2.0 * hsl.z - q;
            
            rgb.r = hue2rgb(p, q, hsl.x + 1.0/3.0);
            rgb.g = hue2rgb(p, q, hsl.x);
            rgb.b = hue2rgb(p, q, hsl.x - 1.0/3.0);
        }
        
        return rgb;
    }

    vec3 rgb2lch(vec3 rgb) {
        vec3 lab = rgb2oklab(rgb);
        float l = lab.x;
        float c = sqrt(lab.y * lab.y + lab.z * lab.z);
        float h = atan(lab.z, lab.y);
        if (h < 0.0) h += 2.0 * 3.14159265359;
        return vec3(l, c, h);
    }

    vec3 lch2rgb(vec3 lch) {
        float l = lch.x;
        float c = lch.y;
        float h = lch.z;
        vec3 lab = vec3(
            l,
            c * cos(h),
            c * sin(h)
        );
        return oklab2rgb(lab);
    }

    vec3 rgb2hsv(vec3 c) {
        vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
        vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
        vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
        
        float d = q.x - min(q.w, q.y);
        float e = 1.0e-10;
        return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
    }
    
    vec3 hsv2rgb(vec3 c) {
        vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
        vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
        return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }
    
    vec3 getComplementaryColor(vec3 color) {
        vec3 hsv = rgb2hsv(color);
        hsv.x = mod(hsv.x + 0.5, 1.0);
        return hsv2rgb(hsv);
    }
    
    vec3 getTriadicColor1(vec3 color) {
        vec3 hsv = rgb2hsv(color);
        hsv.x = mod(hsv.x + 0.333, 1.0);
        return hsv2rgb(hsv);
    }
    
    vec3 getTriadicColor2(vec3 color) {
        vec3 hsv = rgb2hsv(color);
        hsv.x = mod(hsv.x + 0.667, 1.0);
        return hsv2rgb(hsv);
    }
    
    vec3 getTetradicColor1(vec3 color) {
        vec3 hsv = rgb2hsv(color);
        hsv.x = mod(hsv.x + 0.25, 1.0);
        return hsv2rgb(hsv);
    }
    
    vec3 getTetradicColor2(vec3 color) {
        vec3 hsv = rgb2hsv(color);
        hsv.x = mod(hsv.x + 0.75, 1.0);
        return hsv2rgb(hsv);
    }
    
    vec3 getRainbowColor(vec3 baseColor, float intensity) {
        vec3 hsv = rgb2hsv(baseColor);
        float hueShift = intensity / 10.0;
        hsv.x = mod(hsv.x + hueShift, 1.0);
        return hsv2rgb(hsv);
    }

    vec3 interpolateInColorSpace(vec3 color1, vec3 color2, float t) {
        if (colorSpace == 1) {
            vec3 oklab1 = rgb2oklab(color1);
            vec3 oklab2 = rgb2oklab(color2);
            return oklab2rgb(mix(oklab1, oklab2, t));
        } else if (colorSpace == 2) {
            vec3 hsl1 = rgb2hsl(color1);
            vec3 hsl2 = rgb2hsl(color2);
            
            float h1 = hsl1.x;
            float h2 = hsl2.x;
            if (abs(h2 - h1) > 0.5) h2 += h2 < h1 ? 1.0 : -1.0;
            hsl1.x = mix(h1, h2, t);
            if (hsl1.x >= 1.0) hsl1.x -= 1.0;
            
            hsl1.yz = mix(hsl1.yz, hsl2.yz, t);
            return hsl2rgb(hsl1);
        } else if (colorSpace == 3) {
            vec3 lch1 = rgb2lch(color1);
            vec3 lch2 = rgb2lch(color2);
            
            float h1 = lch1.z;
            float h2 = lch2.z;
            if (abs(h2 - h1) > 3.14159265359) h2 += h2 < h1 ? 6.28318530718 : -6.28318530718;
            lch1.z = mix(h1, h2, t);
            if (lch1.z >= 6.28318530718) lch1.z -= 6.28318530718;
            
            lch1.xy = mix(lch1.xy, lch2.xy, t);
            return lch2rgb(lch1);
        }
        
        return mix(color1, color2, t);
    }

    vec4 interpolateColors(vec2 p) {
        float d1 = distance(p, colorPos1);
        float d2 = distance(p, colorPos2);
        float d3 = distance(p, colorPos3);
        float d4 = distance(p, colorPos4);

        d1 = d1 * d1;
        d2 = d2 * d2;
        d3 = d3 * d3;
        d4 = d4 * d4;

        float w1 = 1.0 / (d1 + 0.0001);
        float w2 = 1.0 / (d2 + 0.0001);
        float w3 = 1.0 / (d3 + 0.0001);
        float w4 = 1.0 / (d4 + 0.0001);

        float wSum = w1 + w2 + w3 + w4;
        w1 /= wSum;
        w2 /= wSum;
        w3 /= wSum;
        w4 /= wSum;

        vec3 c1 = u_color1.rgb;
        vec3 c2 = u_color2.rgb;
        vec3 c3 = u_color3.rgb;
        vec3 c4 = u_color4.rgb;

        if (u_RainbowIntensity > 1.5) {
            float rainbowFactor1 = sin(p.x * 2.0 * 3.14159 * u_RainbowIntensity + p.y * 1.5 * 3.14159 * u_RainbowIntensity) * 0.5 + 0.5;
            float rainbowFactor2 = sin(p.x * 1.5 * 3.14159 * u_RainbowIntensity + p.y * 2.0 * 3.14159 * u_RainbowIntensity) * 0.5 + 0.5;
            float rainbowFactor3 = sin(p.x * 2.5 * 3.14159 * u_RainbowIntensity + p.y * 2.5 * 3.14159 * u_RainbowIntensity) * 0.5 + 0.5;
            
            if (u_RainbowIntensity < 2.5) {
                c1 = mix(c1, getComplementaryColor(c1), rainbowFactor1 * 0.5);
                c2 = mix(c2, getComplementaryColor(c2), rainbowFactor2 * 0.5);
                c3 = mix(c3, getComplementaryColor(c3), rainbowFactor3 * 0.5);
                c4 = mix(c4, getComplementaryColor(c4), rainbowFactor1 * 0.5);
            } else if (u_RainbowIntensity < 3.5) {
                vec3 triadic1_1 = getTriadicColor1(c1);
                vec3 triadic2_1 = getTriadicColor2(c1);
                c1 = mix(c1, mix(triadic1_1, triadic2_1, rainbowFactor1), rainbowFactor1 * 0.6);
                
                vec3 triadic1_2 = getTriadicColor1(c2);
                vec3 triadic2_2 = getTriadicColor2(c2);
                c2 = mix(c2, mix(triadic1_2, triadic2_2, rainbowFactor2), rainbowFactor2 * 0.6);
                
                vec3 triadic1_3 = getTriadicColor1(c3);
                vec3 triadic2_3 = getTriadicColor2(c3);
                c3 = mix(c3, mix(triadic1_3, triadic2_3, rainbowFactor3), rainbowFactor3 * 0.6);
                
                vec3 triadic1_4 = getTriadicColor1(c4);
                vec3 triadic2_4 = getTriadicColor2(c4);
                c4 = mix(c4, mix(triadic1_4, triadic2_4, rainbowFactor1), rainbowFactor1 * 0.6);
            } else if (u_RainbowIntensity < 4.5) {
                vec3 tetradic1_1 = getTetradicColor1(c1);
                vec3 complementary1 = getComplementaryColor(c1);
                vec3 tetradic2_1 = getTetradicColor2(c1);
                c1 = mix(c1, mix(tetradic1_1, mix(complementary1, tetradic2_1, rainbowFactor1), rainbowFactor1), rainbowFactor1 * 0.7);
                
                vec3 tetradic1_2 = getTetradicColor1(c2);
                vec3 complementary2 = getComplementaryColor(c2);
                vec3 tetradic2_2 = getTetradicColor2(c2);
                c2 = mix(c2, mix(tetradic1_2, mix(complementary2, tetradic2_2, rainbowFactor2), rainbowFactor2), rainbowFactor2 * 0.7);
                
                vec3 tetradic1_3 = getTetradicColor1(c3);
                vec3 complementary3 = getComplementaryColor(c3);
                vec3 tetradic2_3 = getTetradicColor2(c3);
                c3 = mix(c3, mix(tetradic1_3, mix(complementary3, tetradic2_3, rainbowFactor3), rainbowFactor3), rainbowFactor3 * 0.7);
                
                vec3 tetradic1_4 = getTetradicColor1(c4);
                vec3 complementary4 = getComplementaryColor(c4);
                vec3 tetradic2_4 = getTetradicColor2(c4);
                c4 = mix(c4, mix(tetradic1_4, mix(complementary4, tetradic2_4, rainbowFactor1), rainbowFactor1), rainbowFactor1 * 0.7);
            } else {
                c1 = mix(c1, getRainbowColor(c1, u_RainbowIntensity * rainbowFactor1), rainbowFactor1 * 0.8);
                c2 = mix(c2, getRainbowColor(c2, u_RainbowIntensity * rainbowFactor2), rainbowFactor2 * 0.8);
                c3 = mix(c3, getRainbowColor(c3, u_RainbowIntensity * rainbowFactor3), rainbowFactor3 * 0.8);
                c4 = mix(c4, getRainbowColor(c4, u_RainbowIntensity * rainbowFactor1), rainbowFactor1 * 0.8);
            }
        }

        vec3 result = vec3(0.0);

        vec3 top = interpolateInColorSpace(c1, c2, w2 / (w1 + w2));
        vec3 bottom = interpolateInColorSpace(c3, c4, w4 / (w3 + w4));
        
        result = interpolateInColorSpace(top, bottom, (w3 + w4));

        return vec4(result, 1.0);
    }

    float random(vec2 st) {
        return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
    }

    float perlinNoise(vec2 st) {
        vec2 i = floor(st);
        vec2 f = fract(st);
        
        float a = random(i);
        float b = random(i + vec2(1.0, 0.0));
        float c = random(i + vec2(0.0, 1.0));
        float d = random(i + vec2(1.0, 1.0));
        
        vec2 u = f * f * (3.0 - 2.0 * f);
        
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
    }

    float simplexNoise(vec2 st) {
        const float K1 = 0.366025404;
        const float K2 = 0.211324865;
        
        vec2 i = floor(st + (st.x + st.y) * K1);
        vec2 a = st - i + (i.x + i.y) * K2;
        float m = step(a.y, a.x);
        vec2 o = vec2(m, 1.0 - m);
        vec2 b = a - o + K2;
        vec2 c = a - 1.0 + 2.0 * K2;
        
        vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
        
        float grad1 = random(i) * 2.0 - 1.0;
        float grad2 = random(i + o) * 2.0 - 1.0;
        float grad3 = random(i + 1.0) * 2.0 - 1.0;
        
        vec3 n = h * h * h * h * vec3(dot(a, vec2(grad1, grad1)), dot(b, vec2(grad2, grad2)), dot(c, vec2(grad3, grad3)));
        
        return dot(n, vec3(70.0));
    }

    vec3 generateNoise(vec2 uv, int type, int algorithm) {
        float noiseValue = 0.0;
        
        if (algorithm == 0) {
            // For 1px noise, use resolution directly
            float pixelSize = u_Resolution.x; // Use canvas width for 1px noise
            vec2 pixelUV = floor(uv * pixelSize) / pixelSize;
            noiseValue = random(pixelUV);
        } else if (algorithm == 1) {
            vec2 noiseUV = uv * (1001.0 - u_NoiseSize * 5.0);
            noiseValue = perlinNoise(noiseUV);
        } else if (algorithm == 2) {
            vec2 noiseUV = uv * (1001.0 - u_NoiseSize * 5.0);
            noiseValue = simplexNoise(noiseUV);
        }
        
        if (type == 1) {
            return vec3(noiseValue);
        } else if (type == 2) {
            float scale = (algorithm == 0) ? u_Resolution.x : (1001.0 - u_NoiseSize * 5.0);
            vec2 noiseUV2 = uv * scale + vec2(100.0, 200.0);
            vec2 noiseUV3 = uv * scale + vec2(300.0, 400.0);
            float r = noiseValue;
            float g = 0.0;
            float b = 0.0;
            
            if (algorithm == 0) {
                // For 1px noise, use resolution directly
                float pixelSize = u_Resolution.x; // Use canvas width for 1px noise
                vec2 pixelUV2 = floor(noiseUV2 * pixelSize) / pixelSize;
                vec2 pixelUV3 = floor(noiseUV3 * pixelSize) / pixelSize;
                g = random(pixelUV2);
                b = random(pixelUV3);
            } else if (algorithm == 1) {
                g = perlinNoise(noiseUV2);
                b = perlinNoise(noiseUV3);
            } else if (algorithm == 2) {
                g = simplexNoise(noiseUV2);
                b = simplexNoise(noiseUV3);
            }
            
            return vec3(r, g, b);
        }
        
        return vec3(0.0);
    }

    void main() {
        vec2 p = vec2(v_TexCoord.x * 2.0 - 1.0, v_TexCoord.y * 2.0 - 1.0);
        vec2 q = warpPoint(p);
        vec4 gradientColor = interpolateColors(q);
        
        vec3 finalColor = gradientColor.rgb;
        
        if (u_NoiseEnabled) {
            vec2 unwarpedUV = (p + 1.0) * 0.5;
            vec2 warpedUV = (q + 1.0) * 0.5;
            vec2 noiseUV = mix(unwarpedUV, warpedUV, u_NoiseWrap);
            
            vec3 noiseColor = generateNoise(noiseUV, u_NoiseType, u_NoiseAlgorithm);
            
            vec3 blendedNoise = finalColor;
            if (u_NoiseBlendMode == 0) {
                blendedNoise = mix(finalColor, noiseColor, u_NoiseOpacity);
            } else if (u_NoiseBlendMode == 1) {
                blendedNoise = mix(finalColor, noiseColor, u_NoiseOpacity * 0.6);
            } else if (u_NoiseBlendMode == 2) {
                blendedNoise = mix(finalColor, finalColor * noiseColor, u_NoiseOpacity);
            } else if (u_NoiseBlendMode == 3) {
                blendedNoise = mix(finalColor, abs(finalColor - noiseColor), u_NoiseOpacity);
            } else if (u_NoiseBlendMode == 4) {
                blendedNoise = mix(finalColor, 1.0 - (1.0 - finalColor) * (1.0 - noiseColor), u_NoiseOpacity);
            }
            
            finalColor = blendedNoise;
        }
        
        gl_FragColor = vec4(finalColor, gradientColor.a);
    }
`;

// Mesh gradient classes - extracted and simplified
const MAX_POINTS = 32;

class Warp {
    constructor(parent, which, src = [], dst = []) {
        this.parent = parent;
        this.which = which;
        this.src = src;
        this.dst = dst;
        this.s2 = new Array(MAX_POINTS).fill(0);
        this.w = new Array(MAX_POINTS).fill([0, 0]);
    }

    npoints() {
        return this.parent.npoints;
    }

    get_src() {
        return this.src.slice(0, this.npoints()).map(point => point.slice());
    }

    get_dst() {
        return this.dst.slice(0, this.npoints()).map(point => point.slice());
    }

    distance_squared(x, y, y_is_x) {
        if (y_is_x) {
            const gram = x.map(r => x.map(c => r[0] * c[0] + r[1] * c[1]));
            return x.map((_, r) => x.map((_, c) => gram[r][r] + gram[c][c] - 2 * gram[r][c]));
        } else {
            const gram = x.map(r => y.map(c => r[0] * c[0] + r[1] * c[1]));
            const diagx = x.map(p => p[0] * p[0] + p[1] * p[1]);
            const diagy = y.map(p => p[0] * p[0] + p[1] * p[1]);
            return x.map((_, r) => y.map((_, c) => diagx[r] + diagy[c] - 2 * gram[r][c]));
        }
    }

    rbf(x, y, y_is_x) {
        const dists2 = this.distance_squared(x, y, y_is_x);

        if (y_is_x) {
            const d2max = Math.max(...dists2.flat());
            const dtmp = dists2.map((row, r) => row.map((val, c) => r === c ? d2max : val));
            
            for (let c = 0; c < dtmp[0].length; c++) {
                this.s2[c] = Math.min(...dtmp.map(row => row[c]));
            }
        }

        return dists2.map(row => row.map((val, c) => Math.sqrt(val + this.s2[c])));
    }

    update() {
        if (this.npoints() < 4) return;

        const x = this.get_src();
        const y = this.get_dst();
        const H = this.rbf(x, x, true);
        const w = linsolve(H, y);
        this.w = w;
    }

    warp(verts) {
        if (this.npoints() < 4) return verts.slice();

        const H = this.rbf(verts, this.get_src());
        return H.map(row => {
            return [0, 1].map(c => {
                return row.reduce((sum, val, i) => sum + val * this.w[i][c], 0);
            });
        });
    }
}

class Warps {
    constructor(src = [], dst = [], npoints = 0) {
        this.npoints = npoints;
        this.src = [...src, ...new Array(MAX_POINTS - src.length).fill([0, 0])];
        this.dst = [...dst, ...new Array(MAX_POINTS - dst.length).fill([0, 0])];

        this.src = this.src.map(item => {
            return Array.isArray(item) && item.length === 2 && 
                   typeof item[0] === 'number' && typeof item[1] === 'number' ? 
                   item : [0, 0];
        });

        this.dst = this.dst.map(item => {
            return Array.isArray(item) && item.length === 2 && 
                   typeof item[0] === 'number' && typeof item[1] === 'number' ? 
                   item : [0, 0];
        });

        this.warps = [
            new Warp(this, 0, this.src, this.dst),
            new Warp(this, 1, this.dst, this.src)
        ];
    }

    update() {
        this.warps.forEach(warp => warp.update());
    }

    add(sx, sy, dx, dy, flip) {
        if (flip) {
            [sx, dx] = [dx, sx];
            [sy, dy] = [dy, sy];
        }

        this.src[this.npoints] = [sx, sy];
        this.dst[this.npoints] = [dx, dy];
        this.npoints++;
        this.update();
    }

    add_pair(which, x, y) {
        const idx = which ? 1 : 0;
        const p = this.warps[idx].warp([[x, y]])[0];
        this.add(x, y, p[0], p[1], which);
    }
}

function linsolve(A, b) {
    const rows = A.length;
    const cols = A[0].length;
    const bcols = b[0].length;

    for (let c = 0; c < cols - 1; c++) {
        let maxRow = c;
        let maxVal = Math.abs(A[c][c]);

        for (let r = c + 1; r < rows; r++) {
            const absVal = Math.abs(A[r][c]);
            if (absVal > maxVal) {
                maxVal = absVal;
                maxRow = r;
            }
        }

        if (maxRow !== c) {
            [A[c], A[maxRow]] = [A[maxRow], A[c]];
            [b[c], b[maxRow]] = [b[maxRow], b[c]];
        }

        for (let r = c + 1; r < rows; r++) {
            const factor = A[r][c] / A[c][c];
            for (let i = c; i < cols; i++) {
                A[r][i] -= factor * A[c][i];
            }
            for (let i = 0; i < bcols; i++) {
                b[r][i] -= factor * b[c][i];
            }
        }
    }

    for (let r = rows - 1; r >= 0; r--) {
        for (let c = r + 1; c < cols; c++) {
            for (let i = 0; i < bcols; i++) {
                b[r][i] -= A[r][c] * b[c][i];
            }
        }
        for (let i = 0; i < bcols; i++) {
            b[r][i] /= A[r][r];
        }
    }

    return b;
}

// Mesh Gradient Button Component
class MeshGradientButton {
    constructor(buttonElement, options = {}) {
        this.button = buttonElement;
        this.canvas = null;
        this.ctx = null;
        this.warps = null;
        this.warp = null;
        
        // Options
        this.options = {
            colors: options.colors || {
                tl: '#ff6b6b',
                tr: '#4ecdc4',
                bl: '#45b7d1',
                br: '#96ceb4'
            },
            animated: options.animated !== undefined ? options.animated : true,
            noiseEnabled: options.noiseEnabled !== undefined ? options.noiseEnabled : true,
            noiseType: options.noiseType || 'blackwhite',
            noiseAlgorithm: options.noiseAlgorithm || 'random',
            noiseSize: options.noiseSize || 50, // Larger size = less visible noise
            noiseOpacity: options.noiseOpacity || 0.08, // Reduced noise opacity
            noiseWrap: options.noiseWrap || 0.0,
            animationSpeed: options.animationSpeed || 0.0002,
            hoverSpeed: options.hoverSpeed || 0.01,
            colorSpace: options.colorSpace || 'oklab',
            colorAnimationMultiplier: options.colorAnimationMultiplier || 3.0, // Color points move faster
            warpAnimationMultiplier: options.warpAnimationMultiplier || 0.3, // Warp points move slower
            rainbowIntensity: options.rainbowIntensity || 1
        };
        
        this.colors = this.options.colors;
        this.colorSpace = this.options.colorSpace === 'rgb' ? 0 : 
                         this.options.colorSpace === 'oklab' ? 1 :
                         this.options.colorSpace === 'hsl' ? 2 : 3;
        
        // Animation
        this.isAnimating = this.options.animated;
        this.animationId = null;
        this.pointVelocities = [];
        this.colorPointVelocities = [];
        this.animationSpeed = this.options.animationSpeed;
        this.hoverSpeed = this.options.hoverSpeed;
        this.currentSpeed = this.animationSpeed;
        this.colorAnimationMultiplier = this.options.colorAnimationMultiplier;
        this.warpAnimationMultiplier = this.options.warpAnimationMultiplier;
        
        // Mouse tracking
        this.isHovering = false;
        this.mousePosition = null;
        this.mouseFollowPointIndex = 0; // First warp point follows mouse
        
        // Color points
        this.colorPoints = [];
        this.aspectRatio = 1;
        
        this.init();
    }
    
    init() {
        this.setupCanvas();
        this.setupWebGL();
        this.initializeMesh();
        this.initializeAnimation();
        this.setupHoverListeners();
        this.startAnimation();
    }
    
    setupHoverListeners() {
        this.button.addEventListener('mouseenter', () => {
            this.isHovering = true;
            this.setAnimationSpeed(this.hoverSpeed);
        });
        
        this.button.addEventListener('mouseleave', () => {
            this.isHovering = false;
            this.mousePosition = null;
            this.setAnimationSpeed(this.animationSpeed);
        });
        
        this.button.addEventListener('mousemove', (e) => {
            if (this.isHovering) {
                this.updateMousePosition(e);
            }
        });
    }
    
    updateMousePosition(event) {
        const rect = this.button.getBoundingClientRect();
        
        // Convert mouse position to clip space (-1 to 1)
        // Y is inverted because screen coordinates have origin at top-left
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        
        // Store in clip space coordinates (shader handles aspect ratio internally)
        this.mousePosition = { x, y };
    }
    
    setAnimationSpeed(newSpeed) {
        if (this.currentSpeed === newSpeed) return;
        
        const speedRatio = newSpeed / this.currentSpeed;
        this.currentSpeed = newSpeed;
        
        // Scale existing velocities proportionally to maintain direction
        // Apply multipliers to maintain the relative speed difference
        this.pointVelocities.forEach(velocity => {
            velocity.x *= speedRatio;
            velocity.y *= speedRatio;
        });
        
        this.colorPointVelocities.forEach(velocity => {
            velocity.x *= speedRatio;
            velocity.y *= speedRatio;
        });
    }
    
    setupCanvas() {
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'absolute';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.clipPath = 'inset(0)'; // Will be updated based on text
        this.canvas.style.overflow = 'hidden';
        this.button.appendChild(this.canvas);
        
        // Find the text and icon elements
        this.textElement = this.button.querySelector('.button-text');
        this.iconElement = this.button.querySelector('.button-icon');
        if (!this.textElement) {
            // If no text element found, use button itself
            this.textElement = this.button;
        }
        
        this.updateCanvasSize();
        
        // Update on resize
        const resizeObserver = new ResizeObserver(() => {
            this.updateCanvasSize();
        });
        resizeObserver.observe(this.button);
        if (this.textElement) {
            resizeObserver.observe(this.textElement);
        }
        if (this.iconElement) {
            resizeObserver.observe(this.iconElement);
        }
    }
    
    updateCanvasSize() {
        // Get bounds for both icon and text
        const textRect = this.textElement ? this.textElement.getBoundingClientRect() : null;
        const iconRect = this.iconElement ? this.iconElement.getBoundingClientRect() : null;
        const buttonRect = this.button.getBoundingClientRect();
        
        // Calculate combined bounding box
        let contentLeft, contentTop, contentRight, contentBottom;
        
        if (textRect && iconRect) {
            // Both icon and text exist - use combined bounds
            contentLeft = Math.min(textRect.left, iconRect.left);
            contentTop = Math.min(textRect.top, iconRect.top);
            contentRight = Math.max(textRect.right, iconRect.right);
            contentBottom = Math.max(textRect.bottom, iconRect.bottom);
        } else if (textRect) {
            // Only text exists
            contentLeft = textRect.left;
            contentTop = textRect.top;
            contentRight = textRect.right;
            contentBottom = textRect.bottom;
        } else {
            // Fallback to button bounds
            contentLeft = buttonRect.left;
            contentTop = buttonRect.top;
            contentRight = buttonRect.right;
            contentBottom = buttonRect.bottom;
        }
        
        // Calculate position and size relative to button
        const contentLeftRel = contentLeft - buttonRect.left;
        const contentTopRel = contentTop - buttonRect.top;
        const contentWidth = contentRight - contentLeft;
        const contentHeight = contentBottom - contentTop;
        
        // Make canvas larger than content (for gradient bleed)
        const canvasPadding = 60; // Extra space for gradient rendering
        const visiblePadding = 12; // Padding visible around content
        const canvasWidth = contentWidth + canvasPadding * 2;
        const canvasHeight = contentHeight + canvasPadding * 2;
        
        // Position canvas centered on content (icon + text)
        this.canvas.style.left = `${contentLeftRel - canvasPadding}px`;
        this.canvas.style.top = `${contentTopRel - canvasPadding}px`;
        this.canvas.style.width = `${canvasWidth}px`;
        this.canvas.style.height = `${canvasHeight}px`;
        
        // Set actual canvas size (for WebGL)
        this.canvas.width = canvasWidth;
        this.canvas.height = canvasHeight;
        this.aspectRatio = canvasWidth / canvasHeight;
        
        // Clip canvas to show padding around text (not exact text bounds) with rounded corners
        const clipTop = ((canvasPadding - visiblePadding) / canvasHeight) * 100;
        const clipRight = ((canvasPadding - visiblePadding) / canvasWidth) * 100;
        const clipBottom = ((canvasPadding - visiblePadding) / canvasHeight) * 100;
        const clipLeft = ((canvasPadding - visiblePadding) / canvasWidth) * 100;
        const borderRadius = 12; // Match button border radius
        this.canvas.style.clipPath = `inset(${clipTop}% ${clipRight}% ${clipBottom}% ${clipLeft}% round ${borderRadius}px)`;
        
        // Also add border radius as fallback
        this.canvas.style.borderRadius = `${borderRadius}px`;
        
        if (this.ctx) {
            this.ctx.viewport(0, 0, this.canvas.width, this.canvas.height);
        }
        
        this.updateColorPoints();
        if (this.warp) {
            this.draw();
        }
    }
    
    updateColorPoints() {
        const xBound = Math.min(0.9, 0.9 * this.aspectRatio);
        const yBound = Math.min(0.9, 0.9 / this.aspectRatio);
        
        // Shift colors towards bottom of button (bias Y positions downward)
        // In clip space, Y goes from -1 (bottom) to 1 (top)
        // We want colors centered more towards bottom, so shift Y down by ~0.3
        const yShift = -0.3; // Shift down towards bottom
        
        // Start from corner positions with some randomization, shifted down
        const basePositions = [
            { pos: [-xBound, yBound + yShift], corner: 'tl' },
            { pos: [xBound, yBound + yShift], corner: 'tr' },
            { pos: [-xBound, -yBound + yShift], corner: 'bl' },
            { pos: [xBound, -yBound + yShift], corner: 'br' }
        ];
        
        // Initialize color points with random offset from corners (30-50% from center)
        this.colorPoints = basePositions.map(p => {
            const randomOffset = 0.3 + Math.random() * 0.2; // 30-50% offset
            return {
                pos: [
                    p.pos[0] * randomOffset + (Math.random() - 0.5) * xBound * 0.3,
                    p.pos[1] * randomOffset + (Math.random() - 0.5) * yBound * 0.3
                ],
                corner: p.corner
            };
        });
    }
    
    simulateRandomMovement(frames) {
        // Simulate random mouse movements for specified number of frames
        const fps = 60;
        const frameTime = 1 / fps;
        const totalTime = frames * frameTime; // Should be ~3 seconds
        
        for (let frame = 0; frame < frames; frame++) {
            // Generate random mouse position for this frame
            const xBound = Math.min(0.9, 0.9 * this.aspectRatio);
            const yBound = Math.min(0.9, 0.9 / this.aspectRatio);
            
            // Random position within bounds, biased towards center but can go anywhere
            const randomX = (Math.random() - 0.5) * xBound * 1.5;
            const randomY = (Math.random() - 0.5) * yBound * 1.5;
            
            // Clamp to bounds
            const mouseX = Math.max(-xBound, Math.min(xBound, randomX));
            const mouseY = Math.max(-yBound, Math.min(yBound, randomY));
            
            // Update the first warp point (mouse follower) position
            if (this.warps && this.warps.npoints > 0 && this.warps.src[this.mouseFollowPointIndex]) {
                const point = this.warps.src[this.mouseFollowPointIndex];
                const smoothing = 0.15;
                point[0] += (mouseX - point[0]) * smoothing;
                point[1] += (mouseY - point[1]) * smoothing;
                point[0] = Math.max(-1, Math.min(1, point[0]));
                point[1] = Math.max(-1, Math.min(1, point[1]));
            }
            
            // Update color points with random movement
            this.colorPoints.forEach((colorPoint, index) => {
                // Random movement for each color point (simulate faster movement)
                const moveSpeed = this.hoverSpeed * this.colorAnimationMultiplier; // Use hover speed for simulation
                const randomMoveX = (Math.random() - 0.5) * moveSpeed * 200; // Scale up for 3s simulation
                const randomMoveY = (Math.random() - 0.5) * moveSpeed * 200;
                
                colorPoint.pos[0] += randomMoveX;
                colorPoint.pos[1] += randomMoveY;
                
                // Bounce off boundaries
                const maxX = Math.min(0.9, 0.9 * this.aspectRatio);
                const minX = -maxX;
                const maxY = Math.min(0.9, 0.9 / this.aspectRatio);
                const minY = -maxY;
                
                if (colorPoint.pos[0] <= minX || colorPoint.pos[0] >= maxX) {
                    colorPoint.pos[0] = Math.max(minX, Math.min(maxX, colorPoint.pos[0]));
                }
                if (colorPoint.pos[1] <= minY || colorPoint.pos[1] >= maxY) {
                    colorPoint.pos[1] = Math.max(minY, Math.min(maxY, colorPoint.pos[1]));
                }
            });
            
            // Update warp calculations
            if (this.warps) {
                this.warps.update();
            }
        }
    }
    
    setupWebGL() {
        this.ctx = this.canvas.getContext('webgl', { preserveDrawingBuffer: true });
        if (!this.ctx) {
            console.error('WebGL not supported');
            return;
        }
        
        this.setupPrograms();
        this.setupBuffers();
    }
    
    setupPrograms() {
        const gl = this.ctx;
        const vertexShader = this.createShader(gl.VERTEX_SHADER, VERTEX_SHADER);
        const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
        
        this.program = this.ctx.createProgram();
        this.ctx.attachShader(this.program, vertexShader);
        this.ctx.attachShader(this.program, fragmentShader);
        this.ctx.linkProgram(this.program);
        
        if (!this.ctx.getProgramParameter(this.program, this.ctx.LINK_STATUS)) {
            console.error('Program link error:', this.ctx.getProgramInfoLog(this.program));
        }
    }
    
    createShader(type, source) {
        const shader = this.ctx.createShader(type);
        this.ctx.shaderSource(shader, source);
        this.ctx.compileShader(shader);
        
        if (!this.ctx.getShaderParameter(shader, this.ctx.COMPILE_STATUS)) {
            console.error('Shader compile error:', this.ctx.getShaderInfoLog(shader));
            this.ctx.deleteShader(shader);
            return null;
        }
        
        return shader;
    }
    
    setupBuffers() {
        const position = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
        this.positionBuffer = this.ctx.createBuffer();
        this.ctx.bindBuffer(this.ctx.ARRAY_BUFFER, this.positionBuffer);
        this.ctx.bufferData(this.ctx.ARRAY_BUFFER, position, this.ctx.STATIC_DRAW);
        
        const texcoord = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
        this.texcoordBuffer = this.ctx.createBuffer();
        this.ctx.bindBuffer(this.ctx.ARRAY_BUFFER, this.texcoordBuffer);
        this.ctx.bufferData(this.ctx.ARRAY_BUFFER, texcoord, this.ctx.STATIC_DRAW);
        
        this.indices = new Uint16Array([0, 1, 2, 2, 3, 0]);
        this.indexBuffer = this.ctx.createBuffer();
        this.ctx.bindBuffer(this.ctx.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        this.ctx.bufferData(this.ctx.ELEMENT_ARRAY_BUFFER, this.indices, this.ctx.STATIC_DRAW);
    }
    
    initializeMesh() {
        this.warps = new Warps();
        
        // Add default warp points
        const points = [
            [-0.5, -0.5],
            [-0.5, 0.5],
            [0.5, -0.5],
            [0.5, 0.5]
        ];
        
        points.forEach(([x, y]) => {
            this.warps.add_pair(0, x, y);
        });
        
        this.warp = this.warps.warps[0];
        
        // Initialize color points first
        this.updateColorPoints();
        
        // Simulate 3 seconds of random movement after mesh is set up
        this.simulateRandomMovement(180);
        
        this.draw();
    }
    
    initializeAnimation() {
        // Warp points move slower (less animation)
        this.pointVelocities = [];
        for (let i = 0; i < this.warps.npoints; i++) {
            this.pointVelocities.push({
                x: (Math.random() - 0.5) * this.currentSpeed * this.warpAnimationMultiplier,
                y: (Math.random() - 0.5) * this.currentSpeed * this.warpAnimationMultiplier
            });
        }
        
        // Color points move faster (more animation)
        this.colorPointVelocities = [];
        for (let i = 0; i < this.colorPoints.length; i++) {
            this.colorPointVelocities.push({
                x: (Math.random() - 0.5) * this.currentSpeed * this.colorAnimationMultiplier,
                y: (Math.random() - 0.5) * this.currentSpeed * this.colorAnimationMultiplier
            });
        }
    }
    
    startAnimation() {
        if (!this.isAnimating) return;
        
        const animate = () => {
            if (!this.isAnimating) return;
            
            this.updatePointPositions();
            this.draw();
            
            this.animationId = requestAnimationFrame(animate);
        };
        
        animate();
    }
    
    stopAnimation() {
        this.isAnimating = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
    
    updatePointPositions() {
        // Update warp points
        for (let i = 0; i < this.warps.npoints; i++) {
            const point = this.warps.src[i];
            const velocity = this.pointVelocities[i];
            
            if (point && velocity) {
                // If hovering and this is the mouse-follow point, make it follow cursor
                if (this.isHovering && i === this.mouseFollowPointIndex && this.mousePosition) {
                    // Smoothly interpolate towards mouse position
                    const targetX = this.mousePosition.x;
                    const targetY = this.mousePosition.y;
                    const smoothing = 0.15; // Smoothing factor for following
                    
                    point[0] += (targetX - point[0]) * smoothing;
                    point[1] += (targetY - point[1]) * smoothing;
                    
                    // Clamp to bounds
                    point[0] = Math.max(-1, Math.min(1, point[0]));
                    point[1] = Math.max(-1, Math.min(1, point[1]));
                } else {
                    // Normal bounce animation
                    point[0] += velocity.x;
                    point[1] += velocity.y;
                    
                    if (point[0] <= -1 || point[0] >= 1) {
                        velocity.x = -velocity.x;
                        point[0] = Math.max(-1, Math.min(1, point[0]));
                    }
                    if (point[1] <= -1 || point[1] >= 1) {
                        velocity.y = -velocity.y;
                        point[1] = Math.max(-1, Math.min(1, point[1]));
                    }
                }
            }
        }
        
        // Update color points
        for (let i = 0; i < this.colorPoints.length; i++) {
            const colorPoint = this.colorPoints[i];
            const velocity = this.colorPointVelocities[i];
            
            if (colorPoint && velocity) {
                colorPoint.pos[0] += velocity.x;
                colorPoint.pos[1] += velocity.y;
                
                const maxX = this.aspectRatio;
                const minX = -this.aspectRatio;
                const maxY = 1;
                const minY = -1;
                
                if (colorPoint.pos[0] <= minX || colorPoint.pos[0] >= maxX) {
                    velocity.x = -velocity.x;
                    colorPoint.pos[0] = Math.max(minX, Math.min(maxX, colorPoint.pos[0]));
                }
                if (colorPoint.pos[1] <= minY || colorPoint.pos[1] >= maxY) {
                    velocity.y = -velocity.y;
                    colorPoint.pos[1] = Math.max(minY, Math.min(maxY, colorPoint.pos[1]));
                }
            }
        }
        
        if (this.warps) {
            this.warps.update();
        }
    }
    
    hexToRGBA(hex) {
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        return [r, g, b, 1];
    }
    
    draw() {
        if (!this.ctx || !this.warp) return;
        
        const gl = this.ctx;
        
        gl.clearColor(0.0, 0.0, 0.0, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        
        if (this.warp.npoints() < 4) return;
        
        gl.useProgram(this.program);
        
        // Set uniforms
        this.setUniform('warp', gl.uniform1i, 0, this.warp.which);
        this.setUniform('npoints', gl.uniform1i, 0, this.warp.npoints());
        this.setUniform('aspectRatio', gl.uniform1f, 0, this.aspectRatio);
        this.setUniform('colorSpace', gl.uniform1i, 0, this.colorSpace);
        this.setUniform('u_RainbowIntensity', gl.uniform1f, 0, this.options.rainbowIntensity);
        
        // Noise uniforms
        this.setUniform('u_NoiseEnabled', gl.uniform1i, 0, this.options.noiseEnabled ? 1 : 0);
        this.setUniform('u_NoiseSize', gl.uniform1f, 0, this.options.noiseSize);
        this.setUniform('u_NoiseOpacity', gl.uniform1f, 0, this.options.noiseOpacity);
        this.setUniform('u_NoiseWrap', gl.uniform1f, 0, this.options.noiseWrap);
        
        // Resolution for 1px noise
        const resolutionLoc = gl.getUniformLocation(this.program, 'u_Resolution');
        if (resolutionLoc) {
            gl.uniform2f(resolutionLoc, this.canvas.width, this.canvas.height);
        }
        
        const noiseTypeMap = { 'none': 0, 'blackwhite': 1, 'colors': 2 };
        this.setUniform('u_NoiseType', gl.uniform1i, 0, noiseTypeMap[this.options.noiseType] || 1);
        
        const noiseBlendModeMap = { 'normal': 0, 'overlay': 1, 'multiply': 2, 'difference': 3, 'screen': 4 };
        this.setUniform('u_NoiseBlendMode', gl.uniform1i, 0, noiseBlendModeMap['overlay'] || 1);
        
        const noiseAlgorithmMap = { 'random': 0, 'perlin': 1, 'simplex': 2 };
        this.setUniform('u_NoiseAlgorithm', gl.uniform1i, 0, noiseAlgorithmMap[this.options.noiseAlgorithm] || 0);
        
        // Points
        const points = this.warp.src.slice(0, this.warp.npoints()).flat();
        this.setUniform('points', gl.uniform2fv, 1, points);
        
        const s2 = this.warp.s2.slice(0, this.warp.npoints());
        this.setUniform('s2', gl.uniform1fv, 1, s2);
        
        const weights = this.warp.w.slice(0, this.warp.npoints()).flat();
        this.setUniform('w', gl.uniform2fv, 1, weights);
        
        // Colors
        this.colorPoints.forEach((point, index) => {
            const colorUniform = `u_color${index + 1}`;
            const posUniform = `colorPos${index + 1}`;
            const color = this.colors[point.corner];
            
            this.setUniform(colorUniform, gl.uniform4fv, 1, this.hexToRGBA(color));
            this.setUniform(posUniform, gl.uniform2fv, 1, point.pos);
        });
        
        // Attributes
        const positionAttrib = gl.getAttribLocation(this.program, 'a_Position');
        const texcoordAttrib = gl.getAttribLocation(this.program, 'a_TexCoord');
        
        gl.enableVertexAttribArray(positionAttrib);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.vertexAttribPointer(positionAttrib, 2, gl.FLOAT, false, 0, 0);
        
        gl.enableVertexAttribArray(texcoordAttrib);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.texcoordBuffer);
        gl.vertexAttribPointer(texcoordAttrib, 2, gl.FLOAT, false, 0, 0);
        
        // Draw
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
        
        // Cleanup
        gl.disableVertexAttribArray(positionAttrib);
        gl.disableVertexAttribArray(texcoordAttrib);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
        gl.useProgram(null);
    }
    
    setUniform(name, func, type, value) {
        const loc = this.ctx.getUniformLocation(this.program, name);
        if (loc === null) return;
        
        if (type === 0) {
            func.call(this.ctx, loc, value);
        } else if (type === 1) {
            func.call(this.ctx, loc, new Float32Array(value));
        }
    }
}

// Initialize buttons
document.addEventListener('DOMContentLoaded', () => {
    const button1 = document.getElementById('button1');
    const button2 = document.getElementById('button2');
    const button3 = document.getElementById('button3');
    
    // Button 1 - Default animated
    new MeshGradientButton(button1, {
        colors: BUTTON_COLORS,
        animated: true,
        noiseEnabled: true,
        colorSpace: 'oklab',
        noiseOpacity: 0.08, // Reduced noise opacity
        noiseSize: 50 // Larger size = less visible noise
    });
    
    // Button 2 - Same colors
    new MeshGradientButton(button2, {
        colors: BUTTON_COLORS,
        animated: true,
        noiseEnabled: true,
        colorSpace: 'oklab',
        noiseOpacity: 0.08,
        noiseSize: 50
    });
    
    // Button 3 - Same colors
    new MeshGradientButton(button3, {
        colors: BUTTON_COLORS,
        animated: true,
        noiseEnabled: true,
        colorSpace: 'oklab',
        noiseOpacity: 0.08,
        noiseSize: 50
    });
});

