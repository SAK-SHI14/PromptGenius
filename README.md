# Prompt Genius 🚀
### The Ultimate LLM Prompt Optimizer & A/B Testing Lab

**Prompt Genius** is a production-grade single-page application designed to bridge the gap between "bad" prompts and high-performance AI outputs. Built for prompt engineers and AI enthusiasts, it uses advanced **Meta-Prompting** techniques to refine, benchmark, and score prompts using the Claude Sonnet 4.6 engine.


## 📸 App Preview & Results
![Main UI](./public/screenshot.png)

### Optimization Examples
| Original vs Optimized | Scoring & Metrics |
| :---: | :---: |
| ![Result 1](./public/result1.png) | ![Result 2](./public/result2.png) |

## ✨ Key Features

- **🧠 Meta-Prompting Engine**: Automatically rewrites your prompt with role personas, chain-of-thought instructions, and structural constraints.
- **📊 A/B Benchmarking**: Runs the original and optimized prompts in parallel to show real-world performance differences.
- **🎯 5-Dimension Scoring**: Evaluates outputs on Clarity, Relevance, Completeness, Structure, and Actionability.
- **🛠️ Simulation Mode**: Test the entire workflow for free without an API key using built-in intelligent mocks.
- **🎨 Premium UX**: A stunning dark-mode interface with neon accents, glassmorphism, and smooth Framer Motion animations.

## 🛠️ Tech Stack

- **Framework**: [React 19](https://react.dev/)
- **Build Tool**: [Vite 8](https://vitejs.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **API**: [Anthropic Claude API](https://www.anthropic.com/api)

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/SAK-SHI14/PromptGenius.git
   cd PromptGenius
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

## ⚙️ Configuration

### API Key
The application includes a local proxy to bypass CORS issues. You can enter your Anthropic API Key directly in the UI under the **API Configuration** panel. Your key is stored only in the application state and never sent to any external server other than Anthropic.

### Simulation Mode
Don't have an API key? No problem. Toggle **Simulation Mode** in the sidebar to test the app using realistic mock data.

## 📜 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

