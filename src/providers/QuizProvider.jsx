import { createContext, useContext, useState } from 'react';
import { questions } from '../data/questions.js';
import {
	calculateLevel,
	readStorageValue,
	shuffle,
	writeStorageValue,
} from '../utils.js';
import {
	BEST_RESULT_KEY,
	LAST_RESULT_KEY,
	ROUND_QUESTIONS_COUNT,
	SCREENS,
} from '../constants.js';

const QuizContext = createContext(null);

export function QuizProvider({ children }) {
	const [screen, setScreen] = useState(SCREENS.START);

	const [selectedCategory, setSelectedCategory] = useState('mixed');
	const [roundQuestions, setRoundQuestions] = useState([]);

	const [result, setResult] = useState(null);

	const [bestResult, setBestResult] = useState(() =>
		readStorageValue(BEST_RESULT_KEY),
	);

	// Старт опроса
	const startQuiz = (activeCategory) => {
		// Получаем вопросы нужной категории
		let sourceQuestions = questions;
		if (activeCategory !== 'mixed') {
			sourceQuestions = questions.filter(
				(question) => question.category === activeCategory,
			);
		}

		// Перемешать в рандомном порядке
		const randomOrderedQuestions = shuffle(sourceQuestions);

		// Выбрать нужное кол-во
		const countQuestions = randomOrderedQuestions.slice(
			0,
			ROUND_QUESTIONS_COUNT,
		);

		// Установить как вопросы текущего раунда
		setRoundQuestions(countQuestions);

		// Записываем выбранную категорию в состояние
		setSelectedCategory(activeCategory);

		// Очищаем результат
		setResult(null);

		// Следующий экран
		setScreen(SCREENS.QUIZ);
	};

	// Завершение опроса
	const finishQuiz = (answerRecords, finishedByTimeout = false) => {
		console.log('finishQuiz', answerRecords);

		// Объект вида {id-вопроса: ответ на вопрос}
		const answersByQuestionId = answerRecords.reduce((answers, record) => {
			return {
				...answers,
				[record.questionId]: record.selectedAnswer,
			};
		}, {});

		console.log(answersByQuestionId);

		// массив из объектов вопросов раунда вида {вопрос, выбранный ответ, верный или неверный ответ}
		const review = roundQuestions.map((question) => {
			const selectedAnswer = answersByQuestionId[question.id] || null;
			return {
				...question,
				selectedAnswer,
				isCorrect: selectedAnswer === question.correctAnswer,
			};
		});

		// Статистика
		const correctCount = review.filter((item) => item.isCorrect).length;
		const mistakes = review.filter((item) => !item.isCorrect);
		const percent = Math.round(
			(correctCount / roundQuestions.length) * 100,
		);

		// Объект с текущим результатом
		const nextResult = {
			id: crypto.randomUUID(),
			category: selectedCategory,
			total: roundQuestions.length,
			correctCount,
			mistakesCount: mistakes.length,
			percent,
			level: calculateLevel(percent),
			mistakes,
			finishedByTimeout,
			completedAt: new Date().toISOString(),
		};

		writeStorageValue(LAST_RESULT_KEY, nextResult);

		// Если нет лучшего результата или текущий результат больше "лучшего", то запиываем его в "лучший" результат
		if (!bestResult || nextResult.percent >= bestResult.percent) {
			writeStorageValue(BEST_RESULT_KEY, nextResult);
			setBestResult(nextResult);
		}

		// Переход к экрану с результатом
		setResult(nextResult);
		setScreen(SCREENS.RESULT);
	};

	const restartQuiz = () => {
		console.log('restartQuiz');
		setScreen(SCREENS.START);
		setResult(null);
	}

	return (
		<QuizContext
			value={{
				startQuiz,
				screen,
				roundQuestions,
				finishQuiz,
				result,
				restartQuiz,
				bestResult
			}}
		>
			{children}
		</QuizContext>
	);
}

export function useQuiz() {
	const context = useContext(QuizContext);

	if (!context) {
		throw new Error('useQuiz must be used inside QuizProvider');
	}

	return context;
}
