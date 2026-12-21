const intro = {
  revision: 'I’m getting a head start on tomorrow’s problem set. Want to try one?',
  office: 'I have a few minutes before my next meeting. What would you like to know?',
  notes: 'I caught the equation but missed the last example. Want to compare notes?',
  teach: 'We’re looking at how signals repeat. Want to try a quick question before you go?',
  study: 'I’m revising here for a while. Keep it quiet and pull up a free chair.',
  browse: 'I’m looking for a book on communication systems. The stacks are a good place to start.',
  walk: 'On my way across campus. Where are you headed?',
  meal: 'I took a break to grab a bite. Are you hungry too?',
  queue: 'Almost my turn. What are you thinking of getting?',
  lab: 'I’m checking a program against a few small examples. Want to help me spot a pattern?',
}
export function conversations(open, modal, dining) {
  const $ = (key) => document.querySelector(key)
  let person
  const visited = new Set()
  function page(line, options) {
    $('#reply').textContent = line
    $('#topics').replaceChildren()
    for (const [i, [label, fn]] of options.entries()) {
      const b = document.createElement('button')
      b.textContent = label
      b.onclick = fn
      b.setAttribute('aria-keyshortcuts', String(i + 1))
      $('#topics').append(b)
    }
    $('#topics button')?.focus({ preventScroll: true })
  }
  function bye() {
    modal.close()
  }
  function say(line) {
    page(line, [
      ['Ask something else', menu],
      ['See you around', bye],
    ])
  }
  function quiz() {
    if (person.activity === 'lab') {
      const win = () =>
        say(
          'Exactly. Doubling an even number keeps it even, including zero. I’ll add that as a test case.',
        )
      page('If my inputs are 0, 2, 4 and 6, what do I get after doubling each one?', [
        ['0, 4, 8, 12', win],
        ['2, 4, 6, 8', () => say('That adds two. Try multiplying each input by two instead.')],
        ['Back', menu],
      ])
    } else {
      page('Suppose the signal repeats every half second. How many complete cycles fit in one second?', [
        ['One', () => say('One cycle takes half the second. There’s time for another.')],
        [
          'Two',
          () => say('Right. That’s 2 hertz. The frequency is one divided by the period in seconds.'),
        ],
        ['Back', menu],
      ])
    }
  }
  function directions() {
    const show = (place, line) => () =>
      page(line, [
        [
          'Find on campus map',
          () => {
            modal.close()
            $('#mini').click()
            $('#search').value = place
            $('#search').dispatchEvent(new Event('input'))
          },
        ],
        ['Other places', directions],
        ['Thanks', bye],
      ])
    page('What do you want to find?', [
      [
        'Resource Centre',
        show(
          'Resource Centre',
          'Take the path northwest from Lotus Pond. Look for the two doors facing each other under the RC connector.',
        ),
      ],
      [
        'Food court',
        show(
          'Food Court',
          'Between the canteen building and the OAT, look for the green shade cloth and pointed roofs. Nescafé is farther east.',
        ),
      ],
      [
        'Lecture theatres',
        show(
          'Lecture Theatre',
          'Go south from Lotus Pond, past the Lab Building. The theatres are grouped together near LT Parking.',
        ),
      ],
      ['Back', menu],
    ])
  }
  function lunch() {
    page('What sounds good?', [
      [
        'Something light',
        () =>
          say(
            'I’d try idli with chutney or a fresh juice. Look for the South Indian and juice counters.',
          ),
      ],
      ['A full meal', () => say('I’d go with a thali. Grab a steel plate and try the dal with rice.')],
      [
        'Coffee and a snack',
        () => say('Let’s try a sandwich and cold coffee. We can eat outside under the canopy.'),
      ],
      ['Back', menu],
    ])
  }
  function menu() {
    const p = person
    if (p.activity === 'vendor') {
      return dining.menu(p.outlet, page, bye)
    }
    if (p.activity === 'guard') {
      return page('Welcome to DA-IICT. If you’re walking, use the small gate beside my cabin.', [
        [
          'Where can I ride in?',
          () => say('Use the wide gate for bicycles and scooters. It opens as you approach.'),
        ],
        ['Can you give me directions?', directions],
        ['Thank you', bye],
      ])
    }
    const food = ['meal', 'queue'].includes(p.activity)
    const academic = ['revision', 'notes', 'teach', 'lab', 'study', 'browse'].includes(p.activity)
    const options = []
    if (academic)
      options.push([
        p.activity === 'lab'
          ? 'Try the coding question'
          : p.prof
            ? 'Ask a question about signals'
            : 'Study together',
        quiz,
      ])
    if (food || !academic) options.push(['What would you order?', lunch])
    options.push(['Can you give me directions?', directions])
    if (p.activity === 'walk' || food) {
      options.push([
        'Where do people hang out?',
        () =>
          page('A couple of places come up in student stories. Which one?', [
            [
              'Lotus Pond',
              () =>
                say(
                  'LP is the first circle inside the gate. Some students remember celebrating birthdays there. The path on the right leads towards RC.',
                ),
            ],
            [
              'Open Air Theatre',
              () =>
                say(
                  'Chai with friends on the OAT steps is a favourite memory for some students. Look for the curved seating just north of the cafeteria.',
                ),
            ],
            ['Back', menu],
          ]),
      ])
    } else
      options.push([
        'Where do you like to study?',
        () =>
          say(
            p.prof
              ? 'I like the upstairs reading room. Walk along the corridor to the stairs, turn on the landing and look for room 201.'
              : 'The tables by the windows in RC. You can sit down by facing an empty chair and pressing E.',
          ),
      ])
    options.push(['See you later', bye])
    page(
      (visited.has(p.id) ? 'Good to see you again. ' : '') +
        (p.next && p.activity === 'walk'
          ? 'I’m heading to ' + p.next.name + '. Where are you going?'
          : intro[p.activity]),
      options,
    )
  }
  modal.addEventListener('close', () => {
    if (person) {
      person.talking = false
      visited.add(person.id)
      person = null
    }
  })
  modal.addEventListener('keydown', (e) => {
    if (!person || !modal.open || $('#conversation').hidden || e.repeat) return
    if (e.key.toLowerCase() === 't') {
      e.stopPropagation()
      bye()
    }
    if (/^[1-9]$/.test(e.key)) {
      e.preventDefault()
      $('#topics').children[Number(e.key) - 1]?.click()
    }
  })
  return (p) => {
    if (!p || modal.open) return
    person = p
    p.talking = true
    open('conversation', p.activity === 'vendor' ? p.outlet.name : p.name)
    $('#role').textContent =
      p.activity === 'vendor'
        ? 'Sample menu   /   Food court'
        : p.activity === 'guard'
          ? 'Security   /   Main Gate'
          : (p.prof ? 'Professor' : 'Student') +
            '   /   ' +
            (p.outlet?.name || p.room?.title || (p.activity === 'meal' ? 'Food court' : 'Campus walk'))
    menu()
  }
}
