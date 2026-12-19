
from flask import Flask

app = Flask(__name__)

@app.route('/')
def home():
    return "Hello Jii!!"

@app.route('/about')
def about():
    return "I am learning Docker! \n"

if __name__ == "__main__":
    app.run(host='0.0.0.0', port=5000)


