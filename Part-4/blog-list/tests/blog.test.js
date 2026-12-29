const assert = require('node:assert')
const { test, after, beforeEach, describe } = require('node:test')
const mongoose = require('mongoose')
const supertest = require('supertest')
const app = require('../app')
const helper = require('./test_helper')
const Blog = require('../models/blog')
const User = require('../models/user')

const api = supertest(app)

let token

beforeEach(async () => {
  await Blog.deleteMany({})
  await User.deleteMany({})

  const user = await helper.loggedUser()
  await Blog.insertMany(helper.initialBlogs.map(blog => ({ ...blog, user: user._id })))

  const login = await api.post('/api/login').send(helper.userCreds)
  token = login.body.token
})

describe('When blogs are initally saved to test db', () => {
  test('blogs are returned as json', async () => {
    await api
      .get('/api/blogs')
      .expect(200)
      .expect('Content-Type', /application\/json/)
  })

  test('all blogs are returned', async () => {
    const response = await api.get('/api/blogs')

    assert.strictEqual(response.body.length, helper.initialBlogs.length)
  })

  test('Check each blog post has unique id defined', async () => {
    const response = await api.get('/api/blogs')

    response.body.forEach(blog => {
      assert(blog.id)
      assert.strictEqual(blog._id, undefined)
    })
  })

})

describe('Adding new blog post', () => {
  test('success create new blog', async () => {

    const newBlog =  {
      title: 'Test new bogpost feat',
      author: 'Khajan Bisht',
      url: 'https://test.com/',
      likes: 5
    }

    await api.post('/api/blogs')
      .set('Authorization', `Bearer ${token}`)
      .send(newBlog)
      .expect(201)
      .expect('Content-Type', /application\/json/)

    const blogAtEnd = await helper.blogsInDb()
    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length + 1)

    const titleAtEnd = blogAtEnd.map((n) => n.title)
    assert(titleAtEnd.includes('Test new bogpost feat'))
  })

  test('test missing like value default to 0', async () => {
    const blogWithoutLike =  {
      title: 'Test new bogpost feature without like',
      author: 'Khajan',
      url: 'https://test.com/'
    }

    const response = await api.post('/api/blogs')
      .set('Authorization', `Bearer ${token}`)
      .send(blogWithoutLike)
      .expect(201)
      .expect('Content-Type', /application\/json/)

    const blogAtEnd = await helper.blogsInDb()
    const updatedBlogId = blogAtEnd.find((n) => n.id === response.body.id )

    assert.strictEqual(updatedBlogId.likes, 0)
    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length + 1)
  })

  test('test new blog without title', async () => {
    const blogWithoutTitle =  {
      author: 'Without title',
      url: 'https://test.com/',
      likes: 2
    }

    await api.post('/api/blogs')
      .set('Authorization', `Bearer ${token}`)
      .send(blogWithoutTitle)
      .expect(400)
      .expect('Content-Type', /application\/json/)

    const blogAtEnd = await helper.blogsInDb()
    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length)
  })

  test('test new blog without url', async () => {
    const blogWithoutUrl =  {
      author: 'Without url',
      title: 'This post is without url',
      likes: 3
    }

    await api.post('/api/blogs')
      .set('Authorization', `Bearer ${token}`)
      .send(blogWithoutUrl)
      .expect(400)
      .expect('Content-Type', /application\/json/)

    const blogAtEnd = await helper.blogsInDb()
    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length)
  })

  test('test adding new blog fails if no token provided', async () => {
    const blogWithoutToken = {
      title: 'blog without token',
      author: 'no token',
      url: 'https://test.com/',
      likes: 1
    }

    await api.post('/api/blogs')
      .send(blogWithoutToken)
      .expect(401)

    const blogAtEnd = await helper.blogsInDb()
    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length)
  })

})

describe('Deleting new blog post', () => {
  test('sucess deleted blog post id with status 204', async () => {
    const blogAtStart = await helper.blogsInDb()
    const blogToDelete = blogAtStart[0]

    await api
      .delete(`/api/blogs/${blogToDelete.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204)

    const blogAtEnd = await helper.blogsInDb()

    const ids = blogAtEnd.map(n => n.id)
    assert(!ids.includes(blogToDelete.id))

    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length - 1)
  })
})

describe('Update exisiting blog post', () => {
  test('sucess updated blog post id with status 200', async () => {
    const blogAtStart = await helper.blogsInDb()
    const blogToUpdate = blogAtStart[0]

    const updatedBlog = {
      ...blogToUpdate,
      likes: blogToUpdate.likes + 2,
    }

    await api
      .put(`/api/blogs/${blogToUpdate.id}`)
      .send(updatedBlog)
      .expect(200)

    const blogAtEnd = await helper.blogsInDb()
    const updatedBlogId = blogAtEnd.find(n => n.id === blogToUpdate.id )

    assert.strictEqual(updatedBlogId.likes, blogToUpdate.likes + 2)
    assert.strictEqual(blogAtEnd.length, helper.initialBlogs.length)
  })
})


after(async () => {
  await mongoose.connection.close()
})