// 공동 동기화는 웹에서만 지원하므로 네이티브 앱에는 로그인 기능을 넣지 않는다.
export async function startAuth() { return () => {}; }
export async function signIn() { throw Error("unsupported"); }
export async function signOutDevice() {}
