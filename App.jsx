 import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import FirestoreTest from './FirestoreTest.jsx';
function App() {
  return (
    <Router>
     <Navbar />
     <FirestoreTest/>
    </Router>
  );
}

export default App;