// Offline helper for pack-instruments.py. Compile with TinySoundFont v0.9.
#define TSF_IMPLEMENTATION
#include "tsf.h"

int main(int argc, char **argv) {
    if (argc != 2) return 1;
    tsf *font = tsf_load_filename(argv[1]);
    if (!font) return 1;
    tsf_set_output(font, TSF_MONO, 22050, 0);
    int bank, program, midi, frames;
    float samples[44100];
    while (scanf("%d%d%d%d", &bank, &program, &midi, &frames) == 4) {
        tsf_reset(font);
        tsf_render_float(font, samples, 2048, 0);
        int index = tsf_get_presetindex(font, bank, program);
        if (index < 0 || frames > 44100 || frames <= 0 || !tsf_note_on(font, index, midi, .8f)) return 1;
        tsf_render_float(font, samples, frames, 0);
        fwrite(samples, sizeof(float), frames, stdout);
    }
    tsf_close(font);
}
