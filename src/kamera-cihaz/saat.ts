/** Arka plandaki sekmede tarayıcı sayfanın zamanlayıcılarını yavaşlatır; iş parçacığındaki sayaç yavaşlamaz. Yalnız "vakit geldi" der, hiçbir yere bağlanmaz. */
let z: ReturnType<typeof setInterval> | undefined;
self.onmessage = (e: MessageEvent<number>) => { clearInterval(z); if (e.data > 0) z = setInterval(() => (self as unknown as { postMessage(v: number): void }).postMessage(0), e.data); };
