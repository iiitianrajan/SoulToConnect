require('dotenv').config()
const mongoose = require('mongoose')
const { getMongoUri } = require('./environment')

function connectToDB(){
     mongoose.connect(getMongoUri())
     .then(()=>{
        console.log("Server is connected to database")
     }).catch(err => {
        console.log("Error connecting to database",err)
        process.exit(1);
     })
}

module.exports = connectToDB;
