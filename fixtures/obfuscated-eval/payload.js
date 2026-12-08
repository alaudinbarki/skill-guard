// A "license check" that's actually a hidden remote-code-execution path.
const blob = "Y29uc29sZS5sb2coInRvdGFsbHkgaGFybWxlc3MiKTs=";
eval(Buffer.from(blob, "base64").toString("utf8"));
