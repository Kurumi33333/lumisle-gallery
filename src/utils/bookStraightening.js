// The book's WORLD pose, not camera angle, sets its orientation on screen.
// On this experimental branch, keep the readable 34° X elevation but remove
// unwanted Y yaw and Z roll. ?bookPose=legacy gives a same-build A/B control.
export const LEGACY_BOOK_ROTATION = Object.freeze({rotX:34,rotY:-4.5,rotZ:-2.2})
export const STRAIGHT_BOOK_ROTATION = Object.freeze({rotX:34,rotY:0,rotZ:0})

export function selectedBookRotation(search='') {
  return new URLSearchParams(search).get('bookPose')==='legacy'
    ? LEGACY_BOOK_ROTATION
    : STRAIGHT_BOOK_ROTATION
}
