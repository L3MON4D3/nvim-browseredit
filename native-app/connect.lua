local pipe = vim.uv.new_pipe(false)
assert(pipe)

pipe:connect(sockpath)

vim.api.nvim_buf_attach(0, true, {
	on_lines = function()
		local buf_text = table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, true), "\n")
		pipe:write("BUF:" .. tostring(#buf_text) .. ":" .. buf_text)
	end
})

vim.api.nvim_buf_set_name(0, ("[%s]"):format(name))
vim.bo.buftype = "nofile"
vim.bo.bufhidden = "hide"
vim.bo.swapfile = false

vim.bo.filetype = "markdown"
