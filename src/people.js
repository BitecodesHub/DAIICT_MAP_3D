import { fraction } from './portraits.js'
import { cast } from './humans.js'
const boys =
  'Aarav Rohan Ayaan Dev Neel Parth Jay Kabir Ishaan Manav Nikhil Sid Harsh Jatin Arjun Kunal Dhruv Om Mihir Akash Vansh Yash Varun Vihaan Aniket Shubham Anirudh Rahul Abhinav Rishi Siddharth Aditya Karan Arnav Shrey Pavan Sahil Darshan Aman Omkar Meet Ravindra Vatsal Ankit Naman'.split(
    ' ',
  )
const girls =
  'Aditi Riya Jiya Isha Mira Aanya Tara Nisha Diya Kavya Avni Nidhi Neha Anjali Priya Saumya Rashi Siya Nandini Aisha Amrita Zoya Payal Sakshi Aastha Trisha Khushi Mahek Disha Vidhi Divya Swati Shreya Ananya Sneha Rhea Jhanvi Ishaana Sanjana Hiral Krupa Tanvi Sanika Sonal Radhika'.split(
    ' ',
  )
const surnames =
  'Shah Reddy Vyas Patel Mehta Joshi Menon Singh Rao Iyer Dave Das Desai Kumar Roy Nair Jain Verma Pandey Kulkarni Nanda Mathur Sharma Yadav Bhat Mishra Agarwal Thakkar Vora Trivedi Gupta Parikh Bhatt Rathod Saxena Mehra Bose Kapoor Parmar Soni Solanki Mukherjee Patil Khatri Naik Bajaj Khan Gandhi'.split(
    ' ',
  )
export function identity(id, activity, prof = false, femaleOverride) {
  const hash = (offset, n) => Math.floor(fraction(id, offset) * n)
  const female = femaleOverride ?? hash(1, 100) < 44
  const pool = female ? girls : boys
  const first = pool[hash(2, pool.length)]
  const name = (prof ? 'Prof. ' : '') + first + ' ' + surnames[hash(3, surnames.length)]
  return {
    id,
    name,
    first: prof ? name : first,
    activity,
    prof,
    female,
    phase: fraction(id, 7) * 21,
    size: 0.941 + hash(6, 90) / 1000 + (female ? -0.025 : 0.018),
  }
}

export function population(scene, people, walls) {
  if (!people.length) return { update() {}, near() {}, dispose() {} }
  const actors = cast(scene, people, walls)
  function near([x, z], yaw, room) {
    let target,
      score = Infinity
    for (const p of people) {
      if (p.absent || p.room !== room) continue
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz)
      if (d > 3.55) continue
      const alignment = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1)
      if (alignment < 0.35 && d > 1) continue
      if (
        room?.contents.occluders.some(([u, v, w, h]) => {
          // Clip the sight line against tall dividers and bookcases in local coordinates.
          const a = u + room.x - x,
            b = v - room.d / 2 - z
          const x1 = (a - w / 2) / (dx || 1e-8),
            x2 = (a + w / 2) / (dx || 1e-8)
          const z1 = (b - h / 2) / (dz || 1e-8),
            z2 = (b + h / 2) / (dz || 1e-8)
          return (
            Math.max(0, Math.min(x1, x2), Math.min(z1, z2)) <
            Math.min(1, Math.max(x1, x2), Math.max(z1, z2))
          )
        })
      )
        continue
      const rank = d + 2 * (1 - alignment)
      if (rank < score) {
        score = rank
        target = p
      }
    }
    return target
  }
  return { ...actors, near }
}
