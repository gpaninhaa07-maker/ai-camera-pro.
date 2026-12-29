// SkSL sources for the two processing passes. Plain strings, so they can be compiled and tested outside the app.

/** Pass 1: bilateral noise filter. Averages each pixel with neighbours that look like it, so edges stay sharp. */
export const DENOISE_SKSL = `
uniform shader image;
uniform float stepPx;
uniform float sigma;

half4 main(float2 xy) {
  float3 c = image.eval(xy).rgb;
  float3 acc = float3(0.0);
  float wsum = 0.0;
  float inv = 1.0 / (2.0 * sigma * sigma);
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      float2 o = float2(float(i), float(j));
      float3 s = image.eval(xy + o * stepPx).rgb;
      float3 d = s - c;
      float w = exp(-dot(o, o) * 0.125 - dot(d, d) * inv);
      acc += s * w;
      wsum += w;
    }
  }
  float3 result = acc / wsum;
  return half4(half3(result), 1.0);
}`;

/** Uniform order of FINISH_SKSL, as a flat list. */
export const FINISH_UNIFORMS = [
  "sharpStep",
  "sharpen",
  "clarityStep",
  "clarity",
  "wbR",
  "wbG",
  "wbB",
  "gain",
  "black",
  "white",
  "gamma",
  "contrast",
  "vibrance",
  "aesthetic",
] as const;

/** Pass 2: unsharp mask, local contrast, white balance, exposure, levels, shadow lift, contrast and vibrance. */
export const FINISH_SKSL = `
uniform shader image;
uniform float sharpStep;
uniform float sharpen;
uniform float clarityStep;
uniform float clarity;
uniform float3 wb;
uniform float gain;
uniform float black;
uniform float white;
uniform float gamma;
uniform float contrast;
uniform float vibrance;
uniform float aesthetic;

float luma(float3 c) {
  return dot(c, float3(0.2126, 0.7152, 0.0722));
}

float3 blur9(float2 xy, float s) {
  float3 a = image.eval(xy).rgb * 0.25;
  a += image.eval(xy + float2(s, 0.0)).rgb * 0.125;
  a += image.eval(xy + float2(-s, 0.0)).rgb * 0.125;
  a += image.eval(xy + float2(0.0, s)).rgb * 0.125;
  a += image.eval(xy + float2(0.0, -s)).rgb * 0.125;
  a += image.eval(xy + float2(s, s)).rgb * 0.0625;
  a += image.eval(xy + float2(-s, s)).rgb * 0.0625;
  a += image.eval(xy + float2(s, -s)).rgb * 0.0625;
  a += image.eval(xy + float2(-s, -s)).rgb * 0.0625;
  return a;
}

half4 main(float2 xy) {
  float3 c = image.eval(xy).rgb;

  if (sharpen > 0.0) {
    float3 d = clamp(c - blur9(xy, sharpStep), float3(-0.15), float3(0.15));
    // Differences this small are noise, not detail: leave them alone.
    float keep = smoothstep(0.002, 0.02, length(d));
    c += d * sharpen * 1.6 * keep;
  }

  if (clarity > 0.0) {
    float3 wide = c - blur9(xy, clarityStep);
    float l = luma(c);
    float mid = 1.0 - abs(2.0 * l - 1.0);
    c += wide * clarity * mid;
  }

  c = max(c, float3(0.0)) * wb * gain;
  c = clamp((c - float3(black)) / max(white - black, 0.05), float3(0.0), float3(1.0));
  c = pow(c, float3(gamma));

  float3 curve = c * c * (float3(3.0) - 2.0 * c);
  c = mix(c, curve, contrast);

  float l2 = luma(c);
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(float3(l2), c, 1.0 + vibrance * (1.0 - sat));

  // Soft faded editorial preset: lifted blacks, gently compressed highlights,
  // slightly muted color and a subtle warm tint. Applied only when selected.
  if (aesthetic > 0.0) {
    float3 matte = clamp(c * 0.88 + float3(0.075, 0.070, 0.060), float3(0.0), float3(1.0));
    float matteLuma = luma(matte);
    matte = mix(float3(matteLuma), matte, 0.78);
    matte.r += 0.025;
    matte.b -= 0.018;
    c = mix(c, matte, clamp(aesthetic, 0.0, 1.0));
  }

  return half4(half3(clamp(c, float3(0.0), float3(1.0))), 1.0);
}`;
