<script setup lang="ts">
import { defineComponent, h, useId, type PropType } from 'vue'
import {
  ArrowDownRight,
  ArrowRight,
  BrickWall,
  MapPin,
  Sunset,
  Volume2,
  VolumeX,
  Wind
} from '../icons/lucide'
import { usePrefersReducedMotion } from '../composables/usePrefersReducedMotion'
import {
  useStoneHouseScrollHero,
  type StoneHouseNodes,
  type StoneHouseSheet
} from '../composables/useStoneHouseScrollHero'
import {
  ANCHOR_DETAILS,
  ANCHOR_HOUSE,
  DATA,
  FILM_MP4,
  FILM_WEBM,
  FIRST_IMAGE,
  PLACE,
  PLACE_SHORT,
  POSTER,
  ROOMS,
  type BeatName
} from '../composables/stoneHouseCore'

/** 每一行文字各占一处裁切蒙版，留出上下余量以免削掉字形 */
const Rows = defineComponent({
  name: 'StoneHouseRows',
  props: {
    rows: { type: Array as PropType<readonly string[]>, required: true }
  },
  setup(props) {
    return () =>
      props.rows.map(z =>
        h('span', { class: 'sh-z', key: z }, [h('span', { class: 'sh-zi' }, z)])
      )
  }
})

const ringId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const calm = usePrefersReducedMotion()

const nodes: StoneHouseNodes = {
  segment: null,
  frame: null,
  film: null,
  exposure: null,
  handover: null,
  grain: null,
  grainAfter: null,
  soundButton: null,
  stairs: null,
  title: null,
  parts: {},
  words: [],
  house: null,
  windowPane: null,
  sheets: [],
  names: [],
  descriptions: [],
  next: null,
  index: null
}

const bind = <K extends keyof StoneHouseNodes>(key: K) => (el: unknown) => {
  ;(nodes[key] as unknown) = el
}
const bindPart = (name: BeatName) => (el: unknown) => {
  nodes.parts[name] = el as HTMLElement | null
}
const bindWord = (i: number, name: BeatName) => (el: unknown) => {
  const target = el as HTMLElement | null
  nodes.parts[name] = target
  nodes.words[i] = target
}
const sheet = (i: number): StoneHouseSheet => (nodes.sheets[i] ??= { root: null, img: null, shadow: null })
const bindWord0 = bindWord(0, 'wordStone')
const bindWord1 = bindWord(1, 'wordShadow')
const bindWord2 = bindWord(2, 'wordAir')
const bindSheetRoot = (i: number) => (el: unknown) => {
  sheet(i).root = el as HTMLElement | null
}
const bindSheetImg = (i: number) => (el: unknown) => {
  sheet(i).img = el as HTMLImageElement | null
}
const bindSheetShadow = (i: number) => (el: unknown) => {
  sheet(i).shadow = el as HTMLElement | null
}
const bindName = (i: number) => (el: unknown) => {
  nodes.names[i] = el as HTMLElement
}
const bindDescription = (i: number) => (el: unknown) => {
  nodes.descriptions[i] = el as HTMLElement
}

const { sound, toggleSound, onAnchorClick } = useStoneHouseScrollHero(nodes, calm)
</script>

<template>
  <section :class="['stone-house', { 'sh-calm': calm }]" aria-label="Stone House">
    <div :ref="bind('segment')" class="sh-segment">
      <div :ref="bind('frame')" class="sh-frame">
        <img
          v-if="calm"
          class="sh-film"
          :src="POSTER"
          alt="Two steep green peaks rising from the sea at dusk, seen from a forested ridge"
        />
        <video
          v-else
          :ref="bind('film')"
          class="sh-film"
          preload="auto"
          :poster="FIRST_IMAGE"
          muted
          playsinline
          disablepictureinpicture
          aria-label="A camera flight over a forested ridge above the sea, up stone steps onto a terrace, through a house with a deep timber roof and glass walls, and out over an infinity pool towards two steep peaks"
        >
          <source :src="FILM_MP4" type="video/mp4; codecs=&quot;avc1.640032&quot;" />
          <source :src="FILM_WEBM" type="video/webm" />
        </video>
        <div :ref="bind('exposure')" class="sh-exposure" aria-hidden="true" />
        <div :ref="bind('handover')" class="sh-handover" aria-hidden="true" />
        <div :ref="bind('grain')" class="sh-grain" aria-hidden="true" />

        <div
          class="sh-part sh-brand sh-ink"
          :ref="bindPart('brand')"
          :style="calm ? undefined : { opacity: 0 }"
        >
          <span class="sh-brand-name">Stone House</span>
        </div>
        <span
          class="sh-part sh-private sh-ink sh-small"
          :ref="bindPart('privateNote')"
          :style="calm ? undefined : { opacity: 0 }"
        >Private residence</span>

        <button
          v-if="!calm"
          :ref="bind('soundButton')"
          type="button"
          class="sh-sound"
          data-present="false"
          :aria-pressed="sound"
          @click="toggleSound"
        >
          <Volume2 v-if="sound" :size="14" :stroke-width="1.5" aria-hidden="true" />
          <VolumeX v-else :size="14" :stroke-width="1.5" aria-hidden="true" />
          <span>{{ sound ? 'Sound on' : 'Sound off' }}</span>
        </button>

        <div
          v-if="!calm"
          class="sh-part sh-right sh-bottom sh-light sh-invitation"
          :ref="bindPart('invitation')"
          :style="{ '--xr': 0.052, '--yb': 0.085 }"
        >
          <button type="button" class="sh-invite" :aria-pressed="sound" @click="toggleSound">
            <span class="sh-waves" :data-on="sound" aria-hidden="true">
              <i /><i /><i /><i /><i />
            </span>
            <span>
              <small>{{ sound ? 'Sound on' : 'Best with sound' }}</small>
              <span class="sh-invite-word">
                {{ sound ? 'Now scroll slowly' : 'Turn the sound on' }}
              </span>
            </span>
          </button>
        </div>

        <span
          class="sh-part sh-place sh-ink sh-small"
          :ref="bindPart('place')"
          :style="calm ? undefined : { opacity: 0 }"
        >{{ PLACE }}</span>

        <div
          v-if="calm"
          class="sh-part sh-right sh-bottom sh-light"
          :style="{ '--xr': 0.052, '--yb': 0.1 }"
        >
          <div class="sh-end">
            <div>
              <p class="sh-serif sh-end-sentence">
                Built from
                <br />
                the ground itself.
              </p>
            </div>
            <div class="sh-cta" :ref="bindPart('cta')">
              <a
                :href="`#${ANCHOR_DETAILS}`"
                aria-label="Explore the house"
                @click="onAnchorClick($event, ANCHOR_DETAILS)"
              >
                <svg class="sh-ring" viewBox="0 0 100 100" aria-hidden="true">
                  <defs>
                    <path :id="ringId" d="M 50,50 m -39,0 a 39,39 0 1,1 78,0 a 39,39 0 1,1 -78,0" />
                  </defs>
                  <text>
                    <textPath :href="`#${ringId}`" textLength="243" lengthAdjust="spacing">
                      Explore the house · Explore the house ·
                    </textPath>
                  </text>
                </svg>
                <ArrowDownRight class="sh-arrow" :size="22" :stroke-width="1.25" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <template v-else>
          <div
            class="sh-part sh-one sh-left sh-bottom sh-light"
            :ref="bindPart('one')"
            :style="{ '--x': 0.052, '--yb': 0.085, opacity: 0 }"
          >
            <p><Rows :rows="['Built from', 'the ground itself.']" /></p>
          </div>

          <div class="sh-part sh-left sh-top sh-light" :style="{ '--x': 0.62, '--y': 0.25 }">
            <span class="sh-small" :ref="bindPart('stoneNumber')" style="opacity: 0">
              <b>01</b> / Material
            </span>
            <p class="sh-sentence" :ref="bindPart('stoneSentence')" style="opacity: 0">
              <Rows :rows="['One material.', 'A hundred ways', 'to hold light.']" />
            </p>
            <span
              class="sh-small sh-note"
              :ref="bindPart('stoneNote')"
              style="opacity: 0; margin-top: 18px"
            >Local stone</span>
          </div>

          <div
            class="sh-part sh-left sh-top sh-light sh-achse"
            :ref="bindPart('shadow')"
            :style="{ '--x': 0.507, '--y': 0.042, opacity: 0 }"
          >
            <span class="sh-small"><b>02</b> / Shade</span>
          </div>

          <div
            class="sh-part sh-left sh-top sh-ink sh-row sh-wk"
            :ref="bindPart('wordHead')"
            :style="{ '--x': 0.04, '--y': 0.165, opacity: 0 }"
          >
            <span class="sh-small"><b>03</b> / Elements</span>
          </div>
          <div
            class="sh-part sh-word sh-left sh-frei sh-top sh-ink sh-row sh-w1"
            :ref="bindWord0"
            :style="{ '--x': 0.25, '--y': 0.165, opacity: 0 }"
          >
            <strong><Rows :rows="['Stone']" /></strong>
            <span class="sh-small">Mass</span>
          </div>
          <div
            class="sh-part sh-word sh-left sh-frei sh-top sh-ink sh-row sh-w2"
            :ref="bindWord1"
            :style="{ '--x': 0.525, '--y': 0.165, opacity: 0 }"
          >
            <strong><Rows :rows="['Shadow']" /></strong>
            <span class="sh-small">Filter</span>
          </div>
          <div
            class="sh-part sh-word sh-left sh-frei sh-top sh-ink sh-row sh-w3"
            :ref="bindWord2"
            :style="{ '--x': 0.794, '--y': 0.165, opacity: 0 }"
          >
            <strong><Rows :rows="['Air']" /></strong>
            <span class="sh-small">Void</span>
          </div>

          <div
            class="sh-part sh-left sh-bottom sh-light"
            :ref="bindPart('light')"
            :style="{ '--x': 0.052, '--yb': 0.06, opacity: 0 }"
          >
            <span class="sh-small"><b>04</b> / Light</span>
            <p class="sh-serif sh-light-sentence">
              <Rows :rows="['Between stone', 'and light.']" />
            </p>
          </div>

          <div
            class="sh-part sh-right sh-bottom sh-light"
            :style="{ '--xr': 0.052, '--yb': 0.1 }"
          >
            <div class="sh-end">
              <div>
                <span class="sh-small" :ref="bindPart('endPlace')" style="opacity: 0">
                  {{ PLACE_SHORT }}
                </span>
                <div class="sh-stairs" :ref="bind('stairs')">
                  <p class="sh-serif sh-end-sentence" :ref="bind('title')">
                    Made for
                    <br />
                    the heat.
                  </p>
                </div>
                <p class="sh-end-text" :ref="bindPart('endText')" style="opacity: 0">
                  A house shaped by stone, shade and air.
                </p>
              </div>
              <div
                class="sh-cta"
                :ref="bindPart('cta')"
                style="opacity: 0; visibility: hidden"
              >
                <a
                  :href="`#${ANCHOR_DETAILS}`"
                  aria-label="Explore the house"
                  @click="onAnchorClick($event, ANCHOR_DETAILS)"
                >
                  <svg class="sh-ring" viewBox="0 0 100 100" aria-hidden="true">
                    <defs>
                      <path :id="ringId" d="M 50,50 m -39,0 a 39,39 0 1,1 78,0 a 39,39 0 1,1 -78,0" />
                    </defs>
                    <text>
                      <textPath :href="`#${ringId}`" textLength="243" lengthAdjust="spacing">
                        Explore the house · Explore the house ·
                      </textPath>
                    </text>
                  </svg>
                  <ArrowDownRight class="sh-arrow" :size="22" :stroke-width="1.25" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <div class="sh-after">
      <div :ref="bind('grainAfter')" class="sh-grain" aria-hidden="true" />
      <div
        :ref="bind('next')"
        class="sh-next"
        :id="ANCHOR_DETAILS"
        tabindex="-1"
      >
        <div class="sh-next-head">
          <span class="sh-small">The house</span>
          <h2 class="sh-next-sentence">
            <span v-for="z in ['A house shaped', 'by what was already here.']" :key="z" class="sh-z">
              <span class="sh-zi">{{ z }}</span>
            </span>
          </h2>
          <p class="sh-next-text">
            Stone from the ridge, a roof deep enough to hold the shade, and glass that slides away
            for the air off the sea.
          </p>
        </div>
        <dl class="sh-data">
          <div v-for="d in DATA" :key="d.title" class="sh-datum">
            <MapPin v-if="d.Icon === 'MapPin'" :size="22" :stroke-width="1.3" aria-hidden="true" />
            <BrickWall v-else-if="d.Icon === 'BrickWall'" :size="22" :stroke-width="1.3" aria-hidden="true" />
            <Wind v-else-if="d.Icon === 'Wind'" :size="22" :stroke-width="1.3" aria-hidden="true" />
            <Sunset v-else :size="22" :stroke-width="1.3" aria-hidden="true" />
            <dt class="sh-small">{{ d.title }}</dt>
            <dd>{{ d.value }}</dd>
          </div>
        </dl>
      </div>

      <div v-if="calm" class="sh-stills" :id="ANCHOR_HOUSE" tabindex="-1">
        <figure v-for="r in ROOMS" :key="r.name">
          <img :src="r.image" :alt="r.alt" loading="lazy" decoding="async" />
          <figcaption>
            <b>{{ r.name }}</b>
            <p>{{ r.text }}</p>
          </figcaption>
        </figure>
      </div>

      <div
        v-else
        :ref="bind('house')"
        class="sh-house"
        :id="ANCHOR_HOUSE"
        tabindex="-1"
      >
        <div class="sh-stage">
          <div
            :ref="bind('windowPane')"
            class="sh-window-pane"
          >
            <div
              v-for="(r, i) in ROOMS"
              :key="r.name"
              :ref="bindSheetRoot(i)"
              class="sh-sheet"
              :style="{ zIndex: i }"
            >
              <img
                :ref="bindSheetImg(i)"
                :src="r.image"
                :alt="r.alt"
                :loading="i === 0 ? 'eager' : 'lazy'"
                decoding="async"
              />
              <span
                :ref="bindSheetShadow(i)"
                class="sh-shadow"
                aria-hidden="true"
              />
            </div>
          </div>
          <div
            :ref="bind('index')"
            class="sh-index"
          >
            <span class="sh-small">The residence</span>
            <ol class="sh-names">
              <li
                v-for="(r, i) in ROOMS"
                :key="r.name"
                :ref="bindName(i)"
                class="sh-name"
                :data-on="i === 0"
                :aria-current="i === 0 ? 'step' : undefined"
              >
                <small>0{{ i + 1 }}</small>
                {{ r.name }}
              </li>
            </ol>
            <div class="sh-description" aria-live="polite">
              <p
                v-for="(r, i) in ROOMS"
                :key="r.name"
                :ref="bindDescription(i)"
                :data-on="i === 0"
                :aria-hidden="i !== 0"
              >{{ r.text }}</p>
            </div>
            <a class="sh-request" href="#">
              <span class="sh-request-word">
                <span>Ask about dates</span>
                <span aria-hidden="true">Ask about dates</span>
              </span>
              <ArrowRight :size="16" :stroke-width="1.6" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style src="./StoneHouseScrollHero.css"></style>
