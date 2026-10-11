# Oct 4 mobile Android Back evidence

These are byte-preserving copies of the allowlisted files from `C:\Users\Papa\AppData\Local\Temp\resqcity-uxp02-20261004-back-polish`. The target directory was absent before copying. The 26 PNGs and 26 UIAutomator XML files below were individually checked: source and copied target SHA-256 values match for every file (52/52; 0 missing sources, 0 missing targets, 0 mismatches). No capture was cropped, resized, or edited.

Native context: existing API 36 Pixel 9 AVD, Expo Go app, physical 1080x2424, density 420, font scale 1.0. This is not a physical phone or standalone APK. The checkpoint verifies observed navigation paths only; it does not establish full TalkBack, native submission, status-readback, or owner visual acceptance.

| Capture and interpretation | PNG (SHA-256; source = copy) | UI XML (SHA-256; source = copy) |
| --- | --- | --- |
| Baseline before: Home | `before-home.png` — `6E462466E7B5826C3D163AEA523FBA0C27595B5D7D1BA27170B65EC9ACEDE45C` | `before-home-ui.xml` — `26698EBEC6E98F5F6AECE7D389914B3C032C751696D34BA7CE6593642AFB1B8B` |
| Baseline before: Category | `before-category.png` — `3A0888B8647E97F0774E37AAF915AD6FA53400E4E30925AE2E854E3453F465EA` | `before-category-ui.xml` — `D8169EAF1FCA6DBBFFE8BC371124BA088B0E5BA1CFC5C861156E1A71D1C4EEC1` |
| Baseline before: Details | `before-details.png` — `AED34074A4854E0DC5A646EB14F871D4F1B27840B112A7420949E3B8103561DA` | `before-details-ui.xml` — `09A0F35087F48ADE675C1973BB8F4B84F5B1FF4562D4C0419A4358AA908E9F38` |
| Baseline before: queued Progress | `before-progress.png` — `25F3BA9483AEF8032522969B701129F2AA2F29BFC93D673BDDAF2612858CDE04` | `before-progress-ui.xml` — `D1A25CA3074EB67AD01A66EF40C629C30B62D8EDDBF5D8C208B829377D6DDDE5` |
| Baseline before: Saved Reports | `before-reports.png` — `3D8D538E186C5B1F43F68BECCF83C7BA515843CDA3A0052760B66B250E4516F2` | `before-reports-ui.xml` — `BC76427E6DD8E9CCA2D6D6D90110BD669CD235A16EF26ACBB4DB1AF720D45212` |
| Early `after-home` SystemUI ANR diagnostic; not an accepted app state | `after-home.png` — `C33F4B190275377E11007BF1092A6567471B6E37B9AE232795B700EC9E3216B8` | `after-home-ui.xml` — `F760E53FCA6CEACAD584746DD386797C5FB79D83C445E4543FC8782864A6A059` |
| `after-home-fresh` shows Android launcher, not app Home | `after-home-fresh.png` — `826879640CFF65597646B5387133E5DA38D7EB5C08E058D641DB76E6B99D29EF` | `after-home-fresh-ui.xml` — `603A31687807302AB86B4036E3E4DBD54BC49E415A6D995B900E4D510DA21484` |
| `final-startup` SystemUI ANR diagnostic; not an accepted app state | `final-startup.png` — `531F107D552DB181E1518C5D12E20823C5B9DC0760AA80767A11C670849D59F7` | `final-startup-ui.xml` — `F760E53FCA6CEACAD584746DD386797C5FB79D83C445E4543FC8782864A6A059` |
| Recovered Home | `final-home-ready.png` — `FC675AE1419B6AD761CF2A56F2EF720A5370336D7B5F375245014C00054B235C` | `final-home-ready-ui.xml` — `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| Recovered Category | `final-category.png` — `B5DA8E161B215B3A5B9C8746F365A868E5889D8776CAB9DEBE5CADAD90EF3833` | `final-category-ui.xml` — `4836424D0F9B56EF8DB64E753199EAACA528B39A82BFD901C98A6B1F45733B8B` |
| Recovered Details | `final-details.png` — `9CE2F562381079EA2C24D6F2DE8C46EDF5E5ABCE962B2EAF3C545CF0CE92E2CD` | `final-details-ui.xml` — `E04D6C68B472834432CA5E917DB7D20F17FAEDA4C2FCD8EC2FF2763A7CB3BD10` |
| Recovered queued Progress | `final-progress.png` — `76A4BC6A12290D2661B7AC40ABEC2301927AFCDEBAD640381D6C388DB405A9DA` | `final-progress-ui.xml` — `6D42383A9057E80265405FB33496D77344CCB9595D0318AC6A3F615EADE712A0` |
| Recovered populated Reports | `final-reports.png` — `AACFB93F66AC87A565A3141540FC30663DFA9E8594FD1B6996FDA63B00B6FB46` | `final-reports-ui.xml` — `4E1B10091D407298D69AFD9F45C1C0F8378B46383F2EF7AFBDD77C40AAD4E745` |
| Review reached without Send | `final-review.png` — `92120C953E5FD66EAABC6025CA336E5426B642BE649A94A666DF0A59DB232129` | `final-review-ui.xml` — `CC3B33FC9FE3C81153845DC39E2E0873DFFA685FF00A252B9B6F00C644482BD0` |
| Details with Gboard visible before first Back | `final-ime-settled.png` — `4D755DAA3B5DAEA5F6D9943F812D6DC512416F5BE28EE5A6316F26135C264A3E` | `final-ime-settled-ui.xml` — `7C7496530F3FADD8F2D635CD44684147766DE652C5F39E6A64765CB2E3B14868` |
| First Back hides IME and remains on Details | `final-ime-back.png` — `24FE3EDAC25703AAE5DD90A09D56827B6B7747E96F07C570874798C39461B175` | `final-ime-back-ui.xml` — `7C7496530F3FADD8F2D635CD44684147766DE652C5F39E6A64765CB2E3B14868` |
| Details Back → Category | `final-details-back.png` — `C21FC5EA18163BFE46EA0D6C06518758E7DF41860680F27EFDE395924331E519` | `final-details-back-ui.xml` — `E367214E58DFBCAABDE3D4D99EE39C2D53E8C754A39E2BE98B2DD291CF68A812` |
| Category Back → Home | `final-category-back.png` — `E1FF0951891B41BE382A91982889B4D68CC41DB043A62025659D3EE44CB8F121` | `final-category-back-ui.xml` — `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| Review Back path | `final-review-back.png` — `5A0FFB49E83E53E55C9D628CDBF20C890F985A210CE69765E5AA9588837656FB` | `final-review-back-ui.xml` — `E04D6C68B472834432CA5E917DB7D20F17FAEDA4C2FCD8EC2FF2763A7CB3BD10` |
| Existing queue reopened in Progress | `final-progress-reopened.png` — `C80D2BCAB7B280F4F350DDD6F4F7B3476F46891DEC5C869DB28C02EFE486D52F` | `final-progress-reopened-ui.xml` — `6D42383A9057E80265405FB33496D77344CCB9595D0318AC6A3F615EADE712A0` |
| Progress Back → Home | `final-progress-back.png` — `E9C2B5B1A8014F22C675725A3C29417FB1AD5105CDE15232AD9721EA34E4F7C7` | `final-progress-back-ui.xml` — `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| Reports Back → Home | `final-reports-back.png` — `62C86685AF81C5502F8FBFFD8CA7C2BE1E9D1D568C2A4439650D09EB6E35294E` | `final-reports-back-ui.xml` — `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| Existing queued row opened to cloud Result; Retry not tapped | `queued-result-open.png` — `4D481F2E59AA0658EFBF7E536018CF495A2CC4EB43450E027BE0C178561C7216` | `queued-result-open-ui.xml` — `6D42383A9057E80265405FB33496D77344CCB9595D0318AC6A3F615EADE712A0` |
| Queued Result Back → Home; queue retained | `queued-result-back.png` — `4E362DA36C57FA20C2422783E9818930C06B1F4D7B91E26D2176ED4A72EF3AB5` | `queued-result-back-ui.xml` — `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |
| Intentional Home Back → Android launcher; not a crash | `final-home-exit.png` — `88F7B2BB53C2D0C6AC3C2468918B455BF602923EC54CFDD1E8975EF22F319685` | `final-home-exit-ui.xml` — `ED728E410F28D8DB9CDBC469389BB8B05B5EC5B47D4707ECB1D7509C1E928110` |
| Warm Expo link returned to app Home | `final-restored-home.png` — `EF96563B055DBF97B0DCD9EA2E54466F9578607FB81A38AB416DC5112C7C0B5B` | `final-restored-home-ui.xml` — `35797E9FC54F3EE35C21FADBEB3134FB5C7AC9390DF5F6ED768B47A7879094A5` |

## Attention

Owner reference acceptance, submission-guard and SENT/status Result Back behavior, fresh offline/online delivery and readback/fallback paths, full TalkBack, physical-phone testing, and unverified reduced-motion behavior remain open. No cross-model review was run in this worker slice because the governing packet prohibits nested delegation; the parent orchestrator independently inspects the source and evidence. The historical Oct 3/earlier Oct 4 sections below are retained and labeled as such rather than rewritten as current results.
