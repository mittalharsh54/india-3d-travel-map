// The guide speaks four languages, each over a place where that language is at home.
const fly = (walk, n, hour, ...path) => ({ walk, n, hour, fly: true, even: true, fov: 70, path });
export default {
  name: 'day1-languages',
  shots: {
    india: { n: 72, map: { from: ['home', .95, .5, -.35], go: [[2, 'home', .72, .7, .2, 4]] } },
    hi: fly('hawamahal', 228, 7.8, [-40, 50, 0, 8, 0, 4], [-18, 42, 0, 11, 0, 9], [6, 36, 0, 14, 0, 16]),
    ta: fly('meenakshi', 156, 8.6, [34, 98, 0, 22, 40, 34], [16, 103, 0, 26, 40, 42], [-4, 106, 0, 30, 40, 50]),
    bn: fly('victoria', 144, 16.9, [66, 74, 0, 9, 0, 8], [44, 80, 0, 12, 0, 20], [20, 82, 0, 14, 0, 30]),
    te: fly('golconda', 120, 7.6, [40, 70, 0, 22, -20, 16], [16, 74, 0, 24, -20, 34]),
    kn: fly('hampi', 24, 7.6, [36, 70, 0, 16, 0, 12], [30, 66, 0, 18, 0, 16]), ml: fly('alleppey', 24, 16.8, [34, 26, 0, 3, -8, 12], [30, 24, 0, 3, -8, 11]), gu: fly('ranikivav', 24, 9, [0, 62, 0, 0, 0, 24], [0, 56, 0, 0, 0, 22]), mr: fly('gateway', 24, 17, [-32, 56, 0, 10, 0, 13], [-26, 54, 0, 11, 0, 15]), or: fly('konark', 24, 7.4, [46, 52, 0, 10, 0, 14], [40, 50, 0, 11, 0, 16]),
  },
  // one beat is 12 pictures (.48 s)
  cut: [['india', 72], ['hi', 228, 0, , .1], ['ta', 156, 0, , .1], ['bn', 144, 0, , .1], ['te', 120, 0, , .1], ['kn', 24, 0, , .1], ['ml', 24, 0, , .1], ['gu', 24, 0, , .1], ['mr', 24, 0, , .1], ['or', 24, 0, , .1]],
  caps: [[.1, 2.8, 'Which one is *your* language?', 134],
    [2.96, 11.9, '*हिन्दी*', 150, 1200], [3.3, 11.9, 'Hawa Mahal, Jaipur: 953 small windows, built in 1799', 58, 1395],
    [12.08, 18.1, '*தமிழ்*', 150, 1200], [12.4, 18.1, 'Meenakshi Temple, Madurai: 14 towers of painted figures', 58, 1395],
    [18.32, 23.9, '*বাংলা*', 150, 1200], [18.6, 23.9, 'Victoria Memorial, Kolkata: white Makrana marble, 1921', 58, 1395],
    [24.08, 28.7, '*తెలుగు*', 150, 1200], [24.4, 28.7, 'Golconda, Hyderabad: once the centre of the diamond trade', 58, 1395],
    [28.88, 29.75, '*ಕನ್ನಡ*', 180], [29.84, 30.7, '*മലയാളം*', 160], [30.8, 31.7, '*ગુજરાતી*', 180], [31.76, 32.6, '*मराठी*', 190], [32.72, 33.6, '*ଓଡ଼ିଆ*', 190]],
  voice: [[3.05, 'hi', 'Jaipur’s pink honeycomb façade of 953 small windows, built in 1799.'], [12.2, 'ta', 'A temple city with 14 towers covered in thousands of painted figures.'], [18.45, 'bn', 'A white Makrana marble hall and museum in a large garden, opened in 1921.'], [24.2, 'te', 'A granite citadel once at the centre of the world diamond trade.']],
  label: [[2.88, 33.6]], end: ['Hear India in your language', 'Ten Indian languages. Free, in your browser.'], endFor: 3, cover: 4.5,
  music: { mood: 'play', beat: .48, drums: 6, end: 70, key: 164.81, level: .42 },
};
