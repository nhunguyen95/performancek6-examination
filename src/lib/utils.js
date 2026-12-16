import { sleep } from 'k6';

// Nghỉ ngẫu nhiên vài giây, giống người thật đang đọc trang hoặc điền form
export function think(min, max) {
  sleep(min + Math.random() * (max - min));
}

// Số nguyên ngẫu nhiên, tính cả min và max
export function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function randomItem(list) {
  return list[randomInt(0, list.length - 1)];
}
