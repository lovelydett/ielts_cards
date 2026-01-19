/*
 * IELTS Speaking Lexical Resource Practice
 *
 * This script loads question data from local JSON files and presents
 * interactive exercises to the learner. Questions cover collocation
 * matching, collocation fill‑in, paraphrasing simple sentences into
 * band‑7/8 language and advanced sentence structures. Learners can
 * navigate through the exercises, check their answers and view
 * explanations, all within a single static page.
 */

(function() {
    // Files containing question data. Each file holds 60 tasks of the
    // specified type. The order here does not dictate the display order;
    // once loaded all tasks are shuffled.
    const taskFiles = [
        './data/collocation_matching.json',
        './data/collocation_fill.json',
        './data/paraphrase.json',
        './data/advanced_structure.json'
    ];

    let tasks = [];
    let currentIndex = 0;
    // Store user answers and state by question ID. Each entry may contain
    // properties like answers (an array), checked (boolean) and order
    // (for preserving the shuffled right column in matching tasks).
    const userStates = {};

    // Fetch and load all tasks from JSON files. When complete, shuffle
    // the combined list and render the first question.
    async function loadTasks() {
        try {
            const loaded = await Promise.all(taskFiles.map(path => fetch(path).then(res => res.json())));
            loaded.forEach(arr => {
                tasks = tasks.concat(arr);
            });
            // Shuffle tasks to provide variety. A simple Fisher–Yates
            // shuffle is applied here. Learners can still navigate back
            // and forth through the shuffled order.
            for (let i = tasks.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [tasks[i], tasks[j]] = [tasks[j], tasks[i]];
            }
            updateNav();
            renderQuestion();
        } catch (err) {
            // Provide detailed error information in the UI to help with
            // diagnosing issues when loading the data. This message will
            // display the error name and message so you know why
            // fetching might have failed (for example due to CORS
            // restrictions when opening via file:// protocol).
            console.error('Failed to load tasks:', err);
            const app = document.getElementById('app');
            const message = document.createElement('div');
            message.style.padding = '20px';
            message.textContent = 'Error loading exercises: ' + (err.message || err);
            app.appendChild(message);
        }
    }

    // Render the current question based on its type. Previous answers
    // and evaluation states are restored from userStates. After
    // rendering, navigation controls are updated.
    function renderQuestion() {
        const app = document.getElementById('app');
        app.innerHTML = '';
        const question = tasks[currentIndex];
        const userState = userStates[question.id] || {};
        const card = document.createElement('div');
        card.className = 'question-card';

        // Question type label helps learners understand what skill the
        // exercise targets. The topic is included when available.
        const typeEl = document.createElement('div');
        typeEl.className = 'question-type';
        typeEl.textContent = typeLabel(question.type, question.topic);
        card.appendChild(typeEl);

        // Container for the interactive part of the question. Each
        // render function returns a reference to inputs for evaluation.
        const contentEl = document.createElement('div');
        contentEl.className = 'question-content';
        let answerInputs;
        switch (question.type) {
            case 'collocation_matching':
                answerInputs = renderCollocationMatching(question, userState, contentEl);
                break;
            case 'collocation_fill':
                answerInputs = renderCollocationFill(question, userState, contentEl);
                break;
            case 'paraphrase':
                answerInputs = renderParaphrase(question, userState, contentEl);
                break;
            case 'advanced_structure':
                answerInputs = renderAdvancedStructure(question, userState, contentEl);
                break;
            default:
                contentEl.textContent = 'Unknown question type.';
        }
        card.appendChild(contentEl);

        // Check Answer button. Once clicked, inputs are evaluated and
        // coloured accordingly. The explanation appears below.
        const checkBtn = document.createElement('button');
        checkBtn.textContent = 'Check Answer';
        if (userState.checked) {
            checkBtn.disabled = true;
        }
        checkBtn.addEventListener('click', () => {
            if (!userState.checked) {
                const isAllCorrect = evaluate(question, answerInputs, userState);
                userState.checked = true;
                userStates[question.id] = userState;
                const expEl = document.createElement('div');
                expEl.className = 'explanation';
                expEl.innerHTML = (isAllCorrect ? '<strong>Correct!</strong> ' : '<strong>Some answers are incorrect.</strong> ') + 'Explanation: ' + getExplanation(question);
                const answerKeyEl = buildAnswerKeyElement(question);
                if (answerKeyEl) {
                    expEl.appendChild(answerKeyEl);
                }
                card.appendChild(expEl);
                checkBtn.disabled = true;
            }
        });
        card.appendChild(checkBtn);

        app.appendChild(card);
        updateNav();
    }

    // Provide a human‑readable label for each question type and topic.
    function typeLabel(type, topic) {
        let label;
        switch (type) {
            case 'collocation_matching':
                label = 'Collocation Matching';
                break;
            case 'collocation_fill':
                label = 'Collocation Fill‑in';
                break;
            case 'paraphrase':
                label = 'Paraphrase Fill‑in';
                break;
            case 'advanced_structure':
                label = 'Advanced Structure Fill‑in';
                break;
            default:
                label = 'Exercise';
        }
        if (topic) {
            label += ' — ' + topic;
        }
        return label;
    }

    // Render a collocation matching question. Each left term gets a
    // dropdown to match with a right term. The order of right terms is
    // shuffled once per question and stored in userState.order so that
    // navigating away and back preserves the same options. Returns an
    // array of objects containing the select element and its left term.
    function renderCollocationMatching(q, userState, container) {
        const left = q.left;
        let rightOptions;
        if (userState.order) {
            rightOptions = userState.order;
        } else {
            rightOptions = q.right.slice();
            // Shuffle copy of right array
            for (let i = rightOptions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [rightOptions[i], rightOptions[j]] = [rightOptions[j], rightOptions[i]];
            }
            userState.order = rightOptions;
        }
        const inputs = [];
        left.forEach((item, idx) => {
            const row = document.createElement('div');
            row.style.margin = '6px 0';
            const label = document.createElement('span');
            label.textContent = item + ' ';
            row.appendChild(label);
            const select = document.createElement('select');
            const defaultOpt = document.createElement('option');
            defaultOpt.value = '';
            defaultOpt.textContent = 'Select match…';
            select.appendChild(defaultOpt);
            rightOptions.forEach(opt => {
                const optionEl = document.createElement('option');
                optionEl.value = opt;
                optionEl.textContent = opt;
                select.appendChild(optionEl);
            });
            // Restore previous answer if available
            if (userState.answers && userState.answers[idx] !== undefined) {
                select.value = userState.answers[idx];
                if (userState.checked) {
                    const correct = q.pairs[item] === userState.answers[idx];
                    select.classList.add(correct ? 'correct' : 'incorrect');
                }
            }
            row.appendChild(select);
            inputs.push({ select, item });
            container.appendChild(row);
        });
        return inputs;
    }

    // Render a collocation fill‑in question. Splits the sentence on
    // underscores and inserts text inputs at each blank. Returns an
    // array of input elements.
    function renderCollocationFill(q, userState, container) {
        const parts = q.sentence.split('___');
        const inputs = [];
        for (let i = 0; i < parts.length; i++) {
            container.appendChild(document.createTextNode(parts[i]));
            if (i < parts.length - 1) {
                const input = document.createElement('input');
                input.type = 'text';
                input.size = 10;
                if (userState.answers && userState.answers[i] !== undefined) {
                    input.value = userState.answers[i];
                    if (userState.checked) {
                        const correct = q.answers[i].toLowerCase() === userState.answers[i].trim().toLowerCase();
                        input.classList.add(correct ? 'correct' : 'incorrect');
                    }
                }
                inputs.push(input);
                container.appendChild(input);
            }
        }
        return inputs;
    }

    // Render a paraphrase question. Displays the original simple sentence and
    // the more advanced rewrites with blanks. Each blank becomes a
    // text input. Returns an array of objects mapping inputs to their
    // corresponding rewrite object.
    function renderParaphrase(q, userState, container) {
        const simple = document.createElement('div');
        simple.style.fontStyle = 'italic';
        simple.style.marginBottom = '10px';
        simple.textContent = 'Original: ' + q.simple;
        container.appendChild(simple);
        const inputs = [];
        q.rewrites.forEach((rewrite, idx) => {
            const row = document.createElement('div');
            row.style.margin = '5px 0';
            const parts = rewrite.sentence.split('___');
            for (let i = 0; i < parts.length; i++) {
                row.appendChild(document.createTextNode(parts[i]));
                if (i < parts.length - 1) {
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.size = 12;
                    // Prefill stored answer
                    if (userState.answers && userState.answers[idx] !== undefined) {
                        input.value = userState.answers[idx];
                        if (userState.checked) {
                            const correctAns = rewrite.answers[0];
                            const correct = correctAns.toLowerCase() === userState.answers[idx].trim().toLowerCase();
                            input.classList.add(correct ? 'correct' : 'incorrect');
                        }
                    }
                    inputs.push({ input, rewrite });
                    row.appendChild(input);
                }
            }
            container.appendChild(row);
        });
        return inputs;
    }

    // Render an advanced structure question. Works similarly to the
    // collocation fill‑in but accepts multiple correct options for
    // each blank. Returns an array of input elements.
    function renderAdvancedStructure(q, userState, container) {
        const parts = q.sentence.split('___');
        const inputs = [];
        for (let i = 0; i < parts.length; i++) {
            container.appendChild(document.createTextNode(parts[i]));
            if (i < parts.length - 1) {
                const input = document.createElement('input');
                input.type = 'text';
                input.size = 12;
                if (userState.answers && userState.answers[i] !== undefined) {
                    input.value = userState.answers[i];
                    if (userState.checked) {
                        const correct = q.answers.some(ans => ans.toLowerCase() === userState.answers[i].trim().toLowerCase());
                        input.classList.add(correct ? 'correct' : 'incorrect');
                    }
                }
                inputs.push(input);
                container.appendChild(input);
            }
        }
        return inputs;
    }

    // Evaluate the user inputs for the current question. Colours inputs
    // accordingly and saves answers into userState. Returns true when
    // all answers are correct.
    function evaluate(q, inputs, userState) {
        let correctCount = 0;
        let total = 0;
        const answers = [];
        if (q.type === 'collocation_matching') {
            inputs.forEach(({ select, item }, idx) => {
                const val = select.value;
                answers[idx] = val;
                total++;
                const correct = q.pairs[item] === val;
                if (correct) correctCount++;
                select.classList.remove('correct', 'incorrect');
                select.classList.add(correct ? 'correct' : 'incorrect');
            });
        } else if (q.type === 'collocation_fill') {
            inputs.forEach((input, idx) => {
                const val = input.value || '';
                answers[idx] = val;
                total++;
                const correct = q.answers[idx].toLowerCase() === val.trim().toLowerCase();
                if (correct) correctCount++;
                input.classList.remove('correct', 'incorrect');
                input.classList.add(correct ? 'correct' : 'incorrect');
            });
        } else if (q.type === 'paraphrase') {
            inputs.forEach(({ input, rewrite }, idx) => {
                const val = input.value || '';
                answers[idx] = val;
                total++;
                const correctAns = rewrite.answers[0];
                const correct = correctAns.toLowerCase() === val.trim().toLowerCase();
                if (correct) correctCount++;
                input.classList.remove('correct', 'incorrect');
                input.classList.add(correct ? 'correct' : 'incorrect');
            });
        } else if (q.type === 'advanced_structure') {
            inputs.forEach((input, idx) => {
                const val = input.value || '';
                answers[idx] = val;
                total++;
                const correct = q.answers.some(ans => ans.toLowerCase() === val.trim().toLowerCase());
                if (correct) correctCount++;
                input.classList.remove('correct', 'incorrect');
                input.classList.add(correct ? 'correct' : 'incorrect');
            });
        }
        userState.answers = answers;
        return correctCount === total;
    }

    // Generate the explanation string for a question. For paraphrase
    // questions the individual explanations from each rewrite are
    // concatenated.
    function getExplanation(q) {
        if (q.type === 'paraphrase') {
            return q.rewrites.map(rw => rw.explanation).join(' ');
        }
        return q.explanation;
    }

    // Build a correct-answer element to show after checking.
    function buildAnswerKeyElement(q) {
        const wrapper = document.createElement('div');
        wrapper.className = 'answer-key';
        const title = document.createElement('div');
        title.innerHTML = '<strong>Correct answers:</strong>';
        wrapper.appendChild(title);
        const list = document.createElement('ul');
        list.className = 'answer-key-list';
        if (q.type === 'collocation_matching') {
            q.left.forEach(item => {
                const li = document.createElement('li');
                li.textContent = `${item} \u2014 ${q.pairs[item] || ''}`;
                list.appendChild(li);
            });
        } else if (q.type === 'collocation_fill') {
            q.answers.forEach((ans, idx) => {
                const li = document.createElement('li');
                li.textContent = `Blank ${idx + 1}: ${ans}`;
                list.appendChild(li);
            });
        } else if (q.type === 'paraphrase') {
            q.rewrites.forEach((rewrite, idx) => {
                const li = document.createElement('li');
                li.textContent = `Rewrite ${idx + 1}: ${rewrite.answers.join(' / ')}`;
                list.appendChild(li);
            });
        } else if (q.type === 'advanced_structure') {
            const blankCount = q.sentence.split('___').length - 1;
            if (blankCount <= 1) {
                const li = document.createElement('li');
                li.textContent = `Answer: ${q.answers.join(' / ')}`;
                list.appendChild(li);
            } else {
                q.answers.forEach((ans, idx) => {
                    const li = document.createElement('li');
                    li.textContent = `Blank ${idx + 1}: ${ans}`;
                    list.appendChild(li);
                });
            }
        } else {
            return null;
        }
        wrapper.appendChild(list);
        return wrapper;
    }

    // Update navigation buttons and progress indicator based on
    // currentIndex. Disables buttons at boundaries and updates the
    // progress text.
    function updateNav() {
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        const progress = document.getElementById('progress');
        prevBtn.disabled = currentIndex <= 0;
        nextBtn.disabled = currentIndex >= tasks.length - 1;
        progress.textContent = `Question ${tasks.length ? currentIndex + 1 : 0} of ${tasks.length}`;
    }

    // Event handlers for navigating between questions. When navigating,
    // renderQuestion is called to update the view. Answers and
    // selection orders are preserved via userStates.
    document.getElementById('prevBtn').addEventListener('click', () => {
        if (currentIndex > 0) {
            currentIndex--;
            renderQuestion();
        }
    });
    document.getElementById('nextBtn').addEventListener('click', () => {
        if (currentIndex < tasks.length - 1) {
            currentIndex++;
            renderQuestion();
        }
    });

    // Load tasks once the window has loaded. This ensures the DOM
    // elements referenced by getElementById exist before we attach
    // listeners.
    window.addEventListener('load', loadTasks);
})();
