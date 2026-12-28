// 사진첩은 브라우저 저장소와 사진 고르기를 쓰므로 웹에서만 동작한다. 네이티브 앱에서는 탭을 숨긴다.
export const PHOTOS_SUPPORTED = false;
export const NO_UPLOADS = { pending: 0, error: "" };
const unavailable = async () => { throw Error("사진첩은 웹에서만 쓸 수 있어요."); };
export const pickPhotos = async () => [];
export const cancelPicking = () => {};
export const markProgress = () => {};
export const interruptedPhotos = () => "";
export const addPhoto = unavailable;
export const removePhotos = async () => {};
export const restorePhotos = async () => {};
export const loadPhoto = async () => null;
export const waitForPhoto = () => () => {};
export const savePhoto = unavailable;
export const runUploads = async () => NO_UPLOADS;
export const reverseGeocode = async () => "";
export const resolvePhotoPlace = async () => ({ place: "", source: "" });
export const inspectPhotoFile = async () => ({ takenAt: "", gps: null, date: "", source: "fallback" });
export const createEditedPreview = async () => "";
