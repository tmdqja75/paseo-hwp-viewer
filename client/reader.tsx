import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { clampZoom, gap, maxZoom, minZoom, pageAt, pageInput, pageOffsets, scaleFor, scrollAfterZoom, stepZoom } from "./geometry";
import { listenForPinch, type PinchTarget } from "./pinch";

interface PageImage {
  width: number;
  height: number;
  uri: string;
}

const PageStrip = memo(function PageStrip({ pages, scale, width, height }: {
  pages: PageImage[];
  scale: number;
  width: number;
  height: number;
}) {
  // Leave enough room to align even a short final page with the top of the viewport.
  const lastHeight = pages[pages.length - 1].height * scale;
  return <View style={{
    width, alignItems: "center", gap, backgroundColor: "#525659",
    paddingBottom: Math.max(gap, height - lastHeight),
  }}>
    {pages.map((page, i) => <Image key={i} source={{ uri: page.uri }} resizeMode="stretch"
      accessibilityLabel={`Page ${i + 1}`} style={{
        width: page.width * scale, height: page.height * scale, backgroundColor: "white",
      }} />)}
  </View>;
});

// The web ScrollView is one scrollport for both axes, including at manual zoom.
const scrollStyle = { flex: 1, overflowX: "auto" } as const;

export function Reader({ pages, color }: { pages: PageImage[]; color: string }) {
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [manual, setManual] = useState<number | null>(null);
  const [current, setCurrent] = useState(1);
  const [input, setInput] = useState<string | null>(null);
  const position = useRef({ x: 0, y: 0 });
  const layout = useRef<{ tops: number[]; scale: number } | null>(null);
  // Viewport point to hold still on the next zoom: the cursor for a pinch, else the top centre.
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const widest = useMemo(() => pages.reduce((w, page) => Math.max(w, page.width), 1), [pages]);
  const scale = scaleFor(width, widest, manual);
  const tops = useMemo(() => pageOffsets(pages, scale), [pages, scale]);

  const scaleNow = useRef(scale);
  scaleNow.current = scale;

  useLayoutEffect(() => {
    const before = layout.current;
    const next = before
      ? scrollAfterZoom(position.current, anchor.current ?? { x: width / 2, y: 0 }, width, widest, before, { tops, scale })
      : { x: 0, y: 0 };
    layout.current = { tops, scale };
    anchor.current = null;
    position.current = next;
    scroll.current?.scrollTo({ ...next, animated: false });
  }, [tops]);

  // Trackpad pinch and Ctrl+wheel. Events are merged into one zoom per animation frame.
  useEffect(() => {
    const node = scroll.current?.getScrollableNode?.() as PinchTarget | undefined;
    if (!node?.addEventListener) return;
    let pending: { factor: number; x: number; y: number } | null = null;
    let frame = 0;
    const stop = listenForPinch(node, (factor, x, y) => {
      pending = { factor: (pending?.factor ?? 1) * factor, x, y };
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        const next = clampZoom(scaleNow.current * pending!.factor);
        if (next !== scaleNow.current) {
          anchor.current = { x: pending!.x, y: pending!.y };
          setManual(next);
        }
        pending = null;
      });
    });
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, []);

  function jump(page: number) {
    position.current = { x: position.current.x, y: tops[page - 1] };
    setInput(null);
    setCurrent(page);
    scroll.current?.scrollTo({ ...position.current, animated: false });
  }

  function submit() {
    const page = pageInput(input ?? String(current), pages.length);
    if (page !== null) jump(page);
    else setInput(null);
  }

  function button(label: string, title: string, press: () => void, disabled = false) {
    return <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled }} disabled={disabled} onPress={press}
      style={{ padding: 6, opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ color }}>{title}</Text>
    </Pressable>;
  }

  if (!pages.length) return <Text style={{ color }}>This document has no pages.</Text>;
  return <View testID="hwp-panel" style={{ flex: 1, minHeight: 0 }}>
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", padding: 4 }}>
      {button("Zoom out", "−", () => setManual(stepZoom(scale, -1)), scale <= minZoom)}
      <Text style={{ color }}>{Math.round(scale * 100)}%</Text>
      {button("Zoom in", "+", () => setManual(stepZoom(scale, 1)), scale >= maxZoom)}
      {button("Fit width", "Fit width", () => setManual(null))}
      {button("Actual size", "100%", () => setManual(1))}
      {button("Previous page", "‹", () => jump(current - 1), current <= 1)}
      <TextInput accessibilityLabel="Page number" keyboardType="numeric" selectTextOnFocus
        value={input ?? String(current)} onChangeText={setInput}
        onSubmitEditing={submit} onBlur={() => setInput(null)}
        style={{ color, borderColor: color, borderWidth: 1, width: 54, padding: 4 }} />
      <Text style={{ color }}> / {pages.length}</Text>
      {button("Next page", "›", () => jump(current + 1), current >= pages.length)}
    </View>
    <ScrollView ref={scroll} style={scrollStyle} scrollEventThrottle={16}
      onLayout={e => setHeight(e.nativeEvent.layout.height)}
      onScroll={e => {
        position.current = { x: e.nativeEvent.contentOffset.x, y: e.nativeEvent.contentOffset.y };
        const page = pageAt(tops, position.current.y + 0.5);
        setCurrent(page);
      }}>
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} />
      {width > 0 && <PageStrip pages={pages} scale={scale} height={height}
        width={Math.max(width, widest * scale + gap * 2)} />}
    </ScrollView>
  </View>;
}
