import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Platform, Text, View, useWindowDimensions } from "react-native";
import { AppIcon as Icon, TossPressable } from "./ui";
import { PageIn, TIME, reducedMotion, webTransition } from "./motion";
const {
  ASPECT_OPTIONS,
  defaultPhotoEdit,
  normalizeRotation,
  rotatedSize,
  boundCrop,
  fitCropToAspect,
  rotateEdit,
  dragCrop,
  lockDragDelta,
  hasPhotoEdit,
} = require("./photoEdit");

const WEB = Platform.OS === "web";
const BG = "#111214", PANEL = "#1C1E21", ACCENT = "#FFDA70", MUTED = "#B9BDC3";
const SCRIM = "rgba(0,0,0,0.6)", GUIDE = "rgba(255,255,255,0.45)";
const STAGE_PADDING = 26, HANDLE = 44;
// 기본 여백일 때 위 막대와 아래 도구가 차지하는 높이. 사진 자리가 이만큼을 빼고 360보다 낮으면 여백을 줄인다.
// 실제 사진 자리 높이로 판단하면 여백을 줄인 순간 다시 넓어져 두 모양을 오가므로 창 높이로 계산한다.
const CHROME_HEIGHT = 184, COMPACT_STAGE = 360;
const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };
const center = { alignItems: "center", justifyContent: "center" };
const noTouchScroll = WEB ? { touchAction: "none", userSelect: "none" } : null;
const text = (fontSize, color = "white") => ({ fontSize, color, fontWeight: "700" });

const EMPTY_PHOTO = { file: null, url: "", width: 0, height: 0, failed: false };
const FAILED_PHOTO = { file: null, url: "", width: 0, height: 0, failed: true };

// 원본 파일을 한 번만 열고, 닫히면 임시 주소를 바로 해제한다.
function useSourcePhoto(file) {
  const [photo, setPhoto] = useState(EMPTY_PHOTO);
  useEffect(() => {
    if (!WEB || !file) return undefined;
    let alive = true;
    let url = "";
    try {
      url = URL.createObjectURL(file);
    } catch {
      Promise.resolve().then(() => {
        if (alive) setPhoto({ file, url: "", width: 0, height: 0, failed: true });
      });
      return () => { alive = false; };
    }
    const probe = new window.Image();
    probe.onload = () => {
      if (!alive) return;
      const { naturalWidth: width, naturalHeight: height } = probe;
      setPhoto(width && height ? { file, url, width, height, failed: false } : { file, url: "", width: 0, height: 0, failed: true });
    };
    probe.onerror = () => { if (alive) setPhoto({ file, url: "", width: 0, height: 0, failed: true }); };
    probe.src = url;
    return () => {
      alive = false;
      probe.onload = probe.onerror = null;
      probe.src = "";
      URL.revokeObjectURL(url);
    };
  }, [file]);
  if (!WEB || !file) return FAILED_PHOTO;
  return photo.file === file ? photo : EMPTY_PHOTO;
}

// 저장할 때와 같은 방향으로 보이도록, 회전 전 크기로 놓고 가운데를 기준으로 돌린다.
function RotatedPhoto({ url, rotation, width, height }) {
  // 270도에서 0도로 갈 때 거꾸로 한 바퀴 돌지 않도록 가까운 쪽으로 각도를 이어 간다.
  const [angle, setAngle] = useState(() => normalizeRotation(rotation));
  const turn = normalizeRotation(rotation - angle);
  if (turn) setAngle(angle + (turn > 180 ? turn - 360 : turn));
  if (!WEB || !url) return null;
  const before = rotatedSize(width, height, rotation);
  return React.createElement("img", {
    src: url,
    alt: "",
    draggable: false,
    style: {
      position: "absolute",
      width: before.width,
      height: before.height,
      maxWidth: "none",
      left: "50%",
      top: "50%",
      transform: `translate(-50%, -50%) rotate(${angle}deg)`,
      ...webTransition("transform, width, height", TIME.page),
      pointerEvents: "none",
      userSelect: "none",
    },
  });
}

function Corner({ id, box, drag, glide }) {
  const west = id.includes("w"), north = id.includes("n");
  // 자르기 영역이 작을 때는 터치 영역을 바깥으로 밀어 가운데를 잡고 옮길 수 있게 남긴다.
  const inside = side => Math.max(8, Math.min(HANDLE / 2, (side - 24) / 2));
  const inX = inside(box.width), inY = inside(box.height);
  const armX = Math.min(20, box.width / 3), armY = Math.min(20, box.height / 3);
  const edgeX = west ? { left: HANDLE - inX - 3 } : { right: HANDLE - inX - 3 };
  const edgeY = north ? { top: HANDLE - inY - 3 } : { bottom: HANDLE - inY - 3 };
  return <View {...drag(id)} testID={"crop-" + id} style={{
    position: "absolute", width: HANDLE, height: HANDLE,
    left: west ? box.left - HANDLE + inX : box.left + box.width - inX,
    top: north ? box.top - HANDLE + inY : box.top + box.height - inY,
    ...noTouchScroll, ...glide,
    ...(WEB ? { cursor: west === north ? "nwse-resize" : "nesw-resize" } : null),
  }}>
    <View pointerEvents="none" style={{ position: "absolute", ...edgeX, ...edgeY, width: armX, height: 4, backgroundColor: "white" }} />
    <View pointerEvents="none" style={{ position: "absolute", ...edgeX, ...edgeY, width: 4, height: armY, backgroundColor: "white" }} />
  </View>;
}

function CropOverlay({ crop, width, height, drag, glide }) {
  // 정수 픽셀에 맞춰 네 면의 어두운 막 사이에 틈이 보이지 않게 한다.
  const left = Math.round(crop.x * width), top = Math.round(crop.y * height);
  const box = {
    left, top,
    width: Math.round((crop.x + crop.w) * width) - left,
    height: Math.round((crop.y + crop.h) * height) - top,
  };
  const scrim = style => <View pointerEvents="none" style={{ position: "absolute", backgroundColor: SCRIM, ...glide, ...style }} />;
  const guide = style => <View pointerEvents="none" style={{ position: "absolute", backgroundColor: GUIDE, ...style }} />;
  return <>
    {scrim({ left: 0, right: 0, top: 0, height: box.top })}
    {scrim({ left: 0, right: 0, top: box.top + box.height, bottom: 0 })}
    {scrim({ left: 0, width: box.left, top: box.top, height: box.height })}
    {scrim({ left: box.left + box.width, right: 0, top: box.top, height: box.height })}
    <View {...drag("move")} testID="crop-move" style={{
      position: "absolute", ...box, borderWidth: 1, borderColor: "white",
      ...noTouchScroll, ...glide, ...(WEB ? { cursor: "move" } : null),
    }}>
      {["33.333%", "66.667%"].map(at => <React.Fragment key={at}>
        {guide({ left: at, top: 0, bottom: 0, width: 1 })}
        {guide({ top: at, left: 0, right: 0, height: 1 })}
      </React.Fragment>)}
    </View>
    {["nw", "ne", "sw", "se"].map(id => <Corner key={id} {...{ id, box, drag, glide }} />)}
  </>;
}

function Tool({ title, icon, mirrored, disabled, onPress }) {
  return <TossPressable accessibilityLabel={title} disabled={disabled} onPress={onPress} hoverBg="#33363B"
    style={{ ...center, flex: 1, minHeight: 48, flexDirection: "row", gap: 6, borderRadius: 10, backgroundColor: "#26292D", opacity: disabled ? 0.45 : 1 }}>
    {!!icon && <View style={{ flexShrink: 0, transform: [{ scaleX: mirrored ? -1 : 1 }] }}><Icon name={icon} size={16} color="white" /></View>}
    <Text style={text(13)}>{title}</Text>
  </TossPressable>;
}

// onDone에는 바뀐 것이 없으면 null을 넘기고, 실패하면 편집 화면에 그대로 남는다.
// 내용은 창이 다 닫히면 사라져 원본 사진의 임시 주소를 계속 들고 있지 않는다.
export default function PhotoEditorModal({ visible = true, ...props }) {
  const cancelRef = useRef(null);
  return <Modal visible={visible} transparent accessibilityLabel="사진 편집" animationType={!WEB && reducedMotion() ? "none" : "fade"} onRequestClose={() => cancelRef.current?.()}>
    <Editor {...props} closing={!visible} cancelRef={cancelRef} />
  </Modal>;
}

function Editor({ closing, cancelRef, file, edit: initialEdit, action = "완료", position = 1, total = 1, onCancel, onDone, onSkip }) {
  const photo = useSourcePhoto(file);
  const [edit, setEdit] = useState(() => initialEdit || defaultPhotoEdit());
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // 비율을 고를 때만 자르기 틀이 미끄러지고, 손으로 끌 때는 바로 따라온다.
  const [gliding, setGliding] = useState(false);
  const dragRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const chromeHeight = CHROME_HEIGHT + (position < total ? 44 : 0);
  const compact = useWindowDimensions().height - chromeHeight < COMPACT_STAGE;
  const stagePadding = compact ? 10 : STAGE_PADDING;
  const ready = !!photo.url;
  const turned = rotatedSize(photo.width, photo.height, edit.rotation);
  const scale = ready ? Math.max(0, Math.min(
    (stage.width - stagePadding * 2) / turned.width,
    (stage.height - stagePadding * 2) / turned.height,
  )) : 0;
  const frame = { width: Math.round(turned.width * scale), height: Math.round(turned.height * scale) };
  const locked = !ready || saving || closing;
  const doneLabel = position < total ? "다음" : action;

  const change = next => {
    dragRef.current = null;
    setError("");
    setGliding(false);
    setEdit(next);
  };
  const chooseAspect = id => {
    change(cur => {
      const size = rotatedSize(photo.width, photo.height, cur.rotation);
      return { ...cur, aspect: id, crop: fitCropToAspect(size.width, size.height, id, cur.crop) };
    });
    setGliding(true);
  };

  const endDrag = e => { if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null; };
  const drag = handle => ({
    onPointerDown: e => {
      if (locked || dragRef.current || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      setGliding(false);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      dragRef.current = { pointerId: e.pointerId, handle, x: e.clientX, y: e.clientY, crop: boundCrop(edit.crop) };
    },
    onPointerMove: e => {
      const from = dragRef.current;
      if (!from || from.pointerId !== e.pointerId || !frame.width || !frame.height) return;
      let dx = (e.clientX - from.x) / frame.width, dy = (e.clientY - from.y) / frame.height;
      if (from.handle !== "move" && edit.aspect !== "free") {
        ({ dx, dy } = lockDragDelta(from.crop, from.handle, dx, dy, turned.width, turned.height));
      }
      // 처음 잡은 위치부터의 이동량으로 계산해, 가장자리에 닿았다 돌아와도 손가락과 어긋나지 않는다.
      const crop = dragCrop(from.crop, from.handle, dx, dy, turned.width, turned.height, edit.aspect);
      setEdit(cur => ({ ...cur, crop }));
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onLostPointerCapture: endDrag,
  });

  const savingRef = useRef(false);
  const cancel = () => { if (!closing && !savingRef.current) onCancel(); };
  useEffect(() => { cancelRef.current = cancel; });
  const finish = async (finishAll = false) => {
    if (locked || savingRef.current) return;
    savingRef.current = true;
    dragRef.current = null;
    setSaving(true);
    setError("");
    try {
      await onDone(hasPhotoEdit(edit) ? edit : null, finishAll);
    } catch (error) {
      if (mountedRef.current) setError(error?.name === "QuotaExceededError"
        ? "기기 저장 공간이 부족해요. 오래된 사진이나 브라우저 데이터를 정리해 주세요."
        : "편집한 사진을 만들지 못했어요. 다시 시도해 주세요.");
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <View pointerEvents={closing ? "none" : "auto"} style={{
      flex: 1, backgroundColor: BG,
      ...(WEB ? { paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)", overscrollBehavior: "contain" } : null),
    }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: compact ? 44 : 56 }}>
        <TossPressable accessibilityLabel={total > 1 ? "사진 선택 전체 취소" : "사진 편집 취소"} disabled={saving} onPress={cancel}
          style={{ ...center, minWidth: 64, height: 44, borderRadius: 10 }}>
          <Text style={text(15, MUTED)}>{total > 1 ? "전체 취소" : "취소"}</Text>
        </TossPressable>
        <Text accessibilityRole="header" style={{ ...text(16), flex: 1, textAlign: "center" }}>사진 편집{total > 1 ? ` ${position}/${total}` : ""}</Text>
        <TossPressable accessibilityLabel={saving ? "사진 편집 적용 중" : `사진 ${doneLabel}`} disabled={locked} onPress={() => finish()}
          style={{ ...center, minWidth: 64, height: 44, borderRadius: 10, opacity: locked ? 0.5 : 1 }}>
          <Text style={text(15, ACCENT)}>{saving ? "적용 중…" : doneLabel}</Text>
        </TossPressable>
      </View>

      {position < total && <TossPressable disabled={locked} onPress={() => finish(true)}
        style={{ ...center, minHeight: 44, opacity: locked ? 0.5 : 1 }}>
        <Text style={text(14, ACCENT)}>나머지 {total - position}장 건너뛰기</Text>
      </TossPressable>}
      <View style={{ ...center, flex: 1, minHeight: 0, ...noTouchScroll }}
        onLayout={e => {
          const { width, height } = e.nativeEvent.layout;
          setStage(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
        }}>
        {ready && frame.width > 0 && frame.height > 0 ? (
          <View testID="crop-frame" style={frame}>
            <View pointerEvents="none" style={{ ...fill, overflow: "hidden" }}>
              <RotatedPhoto url={photo.url} rotation={edit.rotation} width={frame.width} height={frame.height} />
            </View>
            <CropOverlay crop={boundCrop(edit.crop)} width={frame.width} height={frame.height} drag={drag}
              glide={gliding ? webTransition("left, top, width, height", TIME.page) : null} />
          </View>
        ) : photo.failed ? (
          <View style={{ ...center, gap: 12, padding: 24 }}>
            <Text accessibilityRole="alert" style={{ ...text(14, MUTED), textAlign: "center", lineHeight: 21 }}>
              이 사진은 편집할 수 없어요.{"\n"}다른 사진으로 다시 시도해 주세요.
            </Text>
            {onSkip && (
              <TossPressable accessibilityLabel="이 사진 건너뛰기" disabled={saving} onPress={() => { if (!closing && !savingRef.current) onSkip(); }} hoverBg="#33363B"
                style={{ ...center, minHeight: 44, paddingHorizontal: 18, borderRadius: 10, backgroundColor: "#26292D" }}>
                <Text style={text(14, ACCENT)}>이 사진 건너뛰기</Text>
              </TossPressable>
            )}
          </View>
        ) : <ActivityIndicator color="white" />}
      </View>

      <View style={{ backgroundColor: PANEL, paddingHorizontal: 12, paddingTop: compact ? 6 : 12, paddingBottom: compact ? 6 : 14 }}>
        <View style={{ width: "100%", maxWidth: 540, alignSelf: "center", gap: compact ? 6 : 10 }}>
          {!!error && <PageIn trigger={error}><Text accessibilityRole="alert" style={{ ...text(13, "#FFAB97"), textAlign: "center" }}>{error}</Text></PageIn>}
          <View style={{ flexDirection: "row", gap: 6 }}>
            {ASPECT_OPTIONS.map(({ id, label }) => {
              const active = edit.aspect === id;
              return <TossPressable key={id} accessibilityLabel={"자르기 비율 " + label} accessibilityState={{ selected: active }}
                disabled={locked} onPress={() => chooseAspect(id)}
                style={{ ...center, flex: 1, height: 44, borderRadius: 10, backgroundColor: active ? ACCENT : "transparent", opacity: locked ? 0.45 : 1 }}>
                <Text style={text(13.5, active ? BG : MUTED)}>{label}</Text>
              </TossPressable>;
            })}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Tool title="왼쪽" icon="refresh" mirrored disabled={locked} onPress={() => change(cur => rotateEdit(cur, -90))} />
            <Tool title="오른쪽" icon="refresh" disabled={locked} onPress={() => change(cur => rotateEdit(cur, 90))} />
            <Tool title="원래대로" disabled={locked || !hasPhotoEdit(edit)} onPress={() => change(defaultPhotoEdit())} />
          </View>
        </View>
      </View>
    </View>
  );
}
